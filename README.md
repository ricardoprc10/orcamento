# O meu orçamento

App pessoal de orçamento para o telemóvel, inspirada no Gestor de Orçamento e feita à medida.
Instala-se a partir do Chrome, abre em ecrã inteiro e funciona sem internet.

**Os registos ficam só no telemóvel.** Este repositório tem apenas o código da app.
Nunca carregues aqui cópias de segurança, históricos ou exportações. Com o Git, o `.gitignore` bloqueia os ficheiros `.json`, `.csv` e `.xlsx`. No envio pelo site do GitHub ("Upload files") não há bloqueio, por isso confirma tu o que arrastas.

## O que faz

- **Início**: o disponível (ou o total com investimentos), quanto podes gastar por dia e as despesas ou receitas por categoria (dia, semana, mês, ano ou período), com a comparação com o período anterior e a previsão do fim do mês.
- **Registar (+)**: despesa, receita ou transferência, com a grelha de categorias, datas rápidas e registos repetidos com um toque.
- **Movimentos**: lista, pesquisa e filtros.
- **Investir**: investimentos agrupados por sítio (Revolut, ActivoBank, …), com o valor atual e o ganho.
- **Mais**: compras planeadas, cartão de crédito, orçamentos, evolução e património, resumo do ano, contas, categorias, pagamentos regulares, metas, cópias de segurança e bloqueio com PIN ou impressão digital.

## Publicar no GitHub Pages

1. Cria um repositório público, por exemplo `orcamento`.
2. Carrega o conteúdo desta pasta, mantendo as subpastas `css/`, `js/` e `js/views/`.
3. Em **Settings → Pages**, escolhe **Deploy from a branch**, depois `main` e `/ (root)`.
4. Abre `https://<o-teu-utilizador>.github.io/orcamento/` no Chrome do telemóvel e toca em **Instalar app**.

Para atualizar, carrega os ficheiros novos por cima, no mesmo repositório. O endereço e os registos mantêm-se.

## Testar no computador

```powershell
python -m http.server 8802 --bind 127.0.0.1
```

Depois abre `http://127.0.0.1:8802/` para a app e `http://127.0.0.1:8802/tests/` para os testes automáticos, que usam só dados inventados.

## Estrutura

| Ficheiro | Para quê |
|---|---|
| `index.html`, `manifest.webmanifest`, `sw.js` | Página, instalação e funcionamento sem internet |
| `css/app.css` | Visual (tema escuro por omissão, claro opcional) |
| `js/calc.js` | Contas: saldos, orçamentos, gráficos, pesquisa |
| `js/store.js` | Guardar e ler os dados no telemóvel; cópias de segurança |
| `js/icons.js` | Ícones e cores das categorias |
| `js/entry.js` | Ecrã de registar movimentos |
| `js/charts.js` | Gráficos de barras |
| `js/lock.js` | Bloqueio com PIN e impressão digital |
| `js/actions.js` | O que acontece ao tocar em cada botão |
| `js/views/*.js` | Cada página da app |
| `tests/` | Testes automáticos |

Sempre que mudares ficheiros, sobe o `VERSION` em `sw.js`, para os telemóveis receberem a versão nova.
