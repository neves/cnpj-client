# cnpj-client

Consulte CNPJs ativos e não ativos no navegador com uma requisição HTTP por base. Módulo ESM com tipos TypeScript, sem dependências de execução.

[Experimente a demonstração](https://neves.github.io/cnpj-client/) · [Base de CNPJs](https://github.com/neves/cnpj) · [npm](https://www.npmjs.com/package/cnpj-client)

## Cliente unificado

A versão 0.3.0 reúne validação, autocomplete e resumo. Para testar esta árvore,
execute `bun install --frozen-lockfile` e `bun run build`. Sirva a pasta
`dist/` por HTTP e importe `./index.js` no navegador.

```js
import { criarClienteCnpj, validarCnpj } from "./index.js";

const id = "00.000.000/0001-91";
const api = criarClienteCnpj({ indice: "/2026-12/cnpj.bin" });
if (validarCnpj(id)) {
  const resumo = await api.buscarResumoCnpj(id);
  console.log(resumo?.situacao_cadastral);
  if (resumo?.situacao_cadastral === "02") {
    console.log((await api.buscarCnpj(id))?.razao_social);
  }
}
```

O cliente carrega cada recurso no primeiro uso. Por padrão, `buscarResumoCnpj` usa o índice de dezembro de 2026 em
`https://r2.cnpj.dpdns.org/2026-12/cnpj.bin`. Para trocar a origem, passe
`indice` com uma URL ou um `File` da mesma competência. A URL do exemplo é relativa
ao seu site. Hospede o objeto com suporte a HTTP Range, sem recompressão.
O resumo lê 1.024 bytes por consulta válida após carregar o módulo e as
tabelas mensais. Com um arquivo local, os dados do arquivo ficam no navegador.

| Recurso | Importação direta | Exportação |
| --- | --- | --- |
| Validação de formato e DVs | `cnpj-client/validacao` | `validarCnpj(id)` |
| Cadastro C5/C6 | `cnpj-client/autocomplete` | `criarClienteCnpj(opcoes)` |
| Resumo por URL ou arquivo | `cnpj-client/resumo` | `criarResumoCnpj({ indice })` |

Para usar uma única função sem instalar o pacote, importe o arquivo de
mesmo nome na pasta publicada. Por exemplo, `import { validarCnpj } from
"./validacao.js"`. O validador exige os dois DVs e devolve um booleano.
```js
import { criarResumoCnpj } from "cnpj-client/resumo";

const buscar = criarResumoCnpj({ indice: "/2026-12/cnpj.bin" });
const resumo = await buscar("00000000000191");
```

Use `resumo !== null` para verificar a presença de uma chave válida e `resumo?.situacao_cadastral === "02"` para verificar se está ativa.

Para ativos, o resumo inclui situação 02, abertura, porte, natureza,
matriz/filial, CNAE, CEP, telefones, Simples e MEI. Para os demais, inclui
situação, motivo e data da situação. Uma chave ausente retorna `null`.
Use o autocomplete para obter nomes, endereço e e-mail. As bases públicas
do autocomplete podem ter competência diferente do arquivo local.

## Módulo público

```js
import { criarClienteCnpj } from "https://autocomplete.cnpjs.workers.dev/client.js";
const { buscarCnpj } = criarClienteCnpj();
console.log(await buscarCnpj("00.000.000/0001-91"));
```

## Instalação npm

A versão 0.0.4 usa 20.000 partições por base. Atualize os clientes anteriores, que dependem da distribuição de 19.900 partições.

- `buscarCnpj` consulta ativos (C5).
- `buscarCnpjInativo` consulta não ativos (C6) em `https://inativos.cnpjs.workers.dev` e inclui `situacao_cadastral`, `motivo_situacao_cadastral` e `data_situacao_cadastral`.
- `buscarCnpjCompleto` consulta ativos e, em caso de ausência, não ativos. Para configurar as duas origens, use `criarClienteCnpj({url, urlInativos})`.

```sh
npm install cnpj-client@0.3.0
```

## Uso

```ts
import { criarClienteCnpj } from "cnpj-client";

const { buscarCnpj } = criarClienteCnpj();
const cadastro = await buscarCnpj("00.000.000/0001-91");
console.log(cadastro?.razao_social);
```

A busca aceita 14 caracteres com ou sem máscara, inclusive ordem alfanumérica com raiz numérica, ou os 12 primeiros dígitos. Dados da Receita Federal com situação cadastral 02 na competência publicada. A consulta é exata e não pesquisa por nome.

- O retorno é uma promessa de `CadastroAtivo | null`. CNPJ ausente, inativo, com dígitos verificadores incorretos ou ordem 0000 retorna `null`.
- Formato inválido gera `TypeError`. Falhas de rede, descompressão e incompatibilidade de dicionário rejeitam a promessa.
- Requer `fetch`, `TextDecoder` e `DecompressionStream("gzip")`. A URL padrão dos ativos é `https://ativos.cnpjs.workers.dev`. O navegador envia o caminho de uma partição compartilhada e seleciona o registro localmente.
- Para uma origem própria, passe `criarClienteCnpj({ url, fetch })`. Ambas as opções são independentes. A origem precisa servir o formato C5. A API original `criarAutocompleteCnpj(url, fetch)` também retorna a função de consulta diretamente.

## Campos de CadastroAtivo

| Campo | Representação |
|---|---|
| `razao_social` | Nome empresarial |
| `porte` | Código de dois dígitos |
| `data_abertura` | Início das atividades do estabelecimento em AAAA-MM-DD ou `null` |
| `natureza_juridica` | Código de quatro dígitos |
| `matriz_filial` | Código da Receita, `"1"` para matriz ou `"2"` para filial |
| `cnae_principal` | Código de sete dígitos |
| `nome_fantasia`, `numero`, `complemento` | Texto ou `null`, preservando zeros à esquerda |
| `cep` | Oito dígitos com zeros à esquerda ou `null` para CEP ausente ou igual a zero |
| `email` | Primeiro endereço reconhecido em minúsculas ou `null` |
| `telefone_1`, `telefone_2` | DDD e número juntos em dez dígitos ou `null`. O segundo retorna `null` quando igual ao primeiro. |
| `simples`, `mei` | Booleanos ou `null` se a raiz não aparece na tabela Simples |

## Desenvolvimento

```sh
bun install --frozen-lockfile
bun test
bun run build
bun run build:site
```

Após o build, execute `node tools/check-imports.mjs` com Node 24 ou superior
para verificar o carregamento sob demanda. Ao publicar por conta própria,
mantenha os arquivos JS gerados lado a lado. Para atualizar o decoder e as
tabelas de dezembro a partir do projeto vizinho, execute
`bun tools/sync-indice.ts` antes do build.

## Compatibilidade

C5 rejeita os arquivos C3. A lista de dez domínios é fixa e endereços fora dela são armazenados por inteiro. Os contatos vêm dos cadastros e não passam por verificação de titularidade ou disponibilidade. Execute `bun run build` para gerar `dist/index.min.js`. O Worker autocomplete publica esse módulo e os dicionários. Os binários ficam nos Workers ativos e inativos. Consulte o [formatos C5 e C6](https://github.com/neves/cnpj/blob/main/docs/autocomplete-format.md).
