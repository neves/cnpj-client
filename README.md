# cnpj-client

Consulte um CNPJ ativo no navegador com uma única requisição HTTP. Módulo ESM com tipos TypeScript, sem dependências de execução.

[Experimente a demonstração](https://neves.github.io/cnpj-client/) · [Base de CNPJs](https://github.com/neves/cnpj) · [npm](https://www.npmjs.com/package/cnpj-client)

## Módulo público

```js
import { criarClienteCnpj } from "https://autocomplete.cnpjs.workers.dev/client.js";
const { buscarCnpj } = criarClienteCnpj();
console.log(await buscarCnpj("00.000.000/0001-91"));
```

## Instalação npm

A versão local 0.0.3 lê C5. Até a publicação do módulo e dos dados C5, use uma origem local compatível para testar os contatos.

```sh
npm install cnpj-client@0.0.3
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
- Requer `fetch`, `TextDecoder` e `DecompressionStream("gzip")`. A URL padrão é `https://autocomplete.cnpjs.workers.dev`. O navegador envia o caminho de uma partição compartilhada e seleciona o registro localmente.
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

C5 rejeita os arquivos C3. A lista de dez domínios é fixa e endereços fora dela são armazenados por inteiro. Os contatos vêm dos cadastros e não passam por verificação de titularidade ou disponibilidade. Execute `bun run build` para gerar `dist/index.min.js`. O projeto cnpj publica esse módulo junto com os dados. Consulte o [formato C5](https://github.com/neves/cnpj/blob/main/docs/autocomplete-format.md).
