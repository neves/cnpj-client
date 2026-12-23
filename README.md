# cnpj-client

Consulte um CNPJ ativo no navegador com uma única requisição HTTP. Módulo ESM com tipos TypeScript, sem dependências de execução.

[Experimente a demonstração](https://neves.github.io/cnpj-client/) · [Base de CNPJs](https://github.com/neves/cnpj) · [npm](https://www.npmjs.com/package/cnpj-client)

## Módulo C2 pelo CDN

```js
import { criarClienteCnpj } from "https://cdn.cnpjs.workers.dev/client.js";
const { buscarCnpj } = criarClienteCnpj();
console.log(await buscarCnpj("00.000.000/0001-91"));
```

## Instalação npm

```sh
npm install cnpj-client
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
- Requer `fetch`, `TextDecoder` e `DecompressionStream("gzip")`. A URL padrão é `https://autocomplete-v2.cnpjs.workers.dev`. O navegador envia o caminho de uma partição compartilhada e seleciona o registro localmente.
- Para uma origem própria, passe `criarClienteCnpj({ url, fetch })`. Ambas as opções são independentes. A origem precisa servir o formato C2. A API original `criarAutocompleteCnpj(url, fetch)` também retorna a função de consulta diretamente.

## Campos de CadastroAtivo

| Campo | Representação |
|---|---|
| `razao_social` | Nome empresarial |
| `porte` | Código de dois dígitos |
| `data_abertura` | Início das atividades do estabelecimento em AAAA-MM-DD ou `null` |
| `natureza_juridica` | Código de quatro dígitos |
| `matriz_filial` | Código da Receita, `"1"` para matriz ou `"2"` para filial |
| `cnae_principal` | Código de sete dígitos |
| `nome_fantasia`, `cep`, `numero`, `complemento` | Texto ou `null`, preservando zeros à esquerda |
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

O módulo C2 lê porte, natureza jurídica e CNAE diretamente. Novos valores dentro das larguras de cada campo não exigem recompilação. Execute `bun run build:cdn` para gerar o módulo público e os cabeçalhos CORS. Preserve a API pública e a origem de dados das versões anteriores. O npm 0.0.1 usa a origem C1 original. Consulte o [formato C2](https://github.com/neves/cnpj/blob/main/docs/autocomplete-format.md).
