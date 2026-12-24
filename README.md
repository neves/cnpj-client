# cnpj-client

Consulte CNPJs ativos e não ativos no navegador com uma requisição HTTP por base. Módulo ESM com tipos TypeScript, sem dependências de execução.

[Experimente a demonstração](https://neves.github.io/cnpj-client/) · [Base de CNPJs](https://github.com/neves/cnpj) · [npm](https://www.npmjs.com/package/cnpj-client)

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
npm install cnpj-client@0.0.4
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

O pacote inclui o módulo ESM, a versão minificada e as declarações TypeScript.

## Compatibilidade

C5 rejeita os arquivos C3. A lista de dez domínios é fixa e endereços fora dela são armazenados por inteiro. Os contatos vêm dos cadastros e não passam por verificação de titularidade ou disponibilidade. Execute `bun run build` para gerar `dist/index.min.js`. O Worker autocomplete publica esse módulo e os dicionários. Os binários ficam nos Workers ativos e inativos. Consulte o [formatos C5 e C6](https://github.com/neves/cnpj/blob/main/docs/autocomplete-format.md).

## Consulta de existência

```ts
const api = criarClienteCnpj();
await api.existeCnpjAtivo("00.000.000/0001-91"); // true
await api.existeCnpjInativo("00.000.000/0001-91"); // false
```

Para ordem 0001, cada método pede um byte por HTTP Range em
`https://r2.cnpj.dpdns.org` (opção `urlBitmaps`). Para ordens numéricas de 0002 a 9999,
a consulta lê oito bytes do diretório de `ativas-filiais.bin` ou
`inativas-filiais.bin` e, se houver registros, lê o intervalo do prefixo.
Ordens alfanuméricas consultam o cadastro da base correspondente. Inativo inclui toda situação diferente
de 02. Um CNPJ ausente retorna false nos dois métodos. Falhas HTTP rejeitam
a promessa.
