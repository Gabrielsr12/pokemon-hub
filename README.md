# POKE HUB

Hub de jogos Pokémon em estilo console retrô:

- **Pokédex**: os 1.025 Pokémon e 326 formas, com status, tipos, fraquezas, habilidades, evoluções, golpes e entradas da Pokédex.
- **Quem é esse Pokémon?**: adivinhe pela silhueta.
- **Batalha de cartas**: 5 cartas contra a CPU, com escolha de golpes, efeitos e música.
- **Ranking**: perfil de treinador e placar online de cada jogo, salvos no Supabase.

Os dados vêm da base oficial da [PokéAPI v2](https://github.com/PokeAPI/pokeapi) e estão em `public/data/`. O site é estático e não precisa de framework.

## Estrutura

```
public/            site publicado (index.html + data/)
scripts/           build-config.mjs gera public/config.js com a URL e a chave do Supabase
supabase/          migrations/0001_pokehub.sql cria tabelas, regras (RLS) e funções
vercel.json        diz à Vercel para rodar o build e publicar a pasta public/
```

## 1. Banco no Supabase

Projeto: **pokehub** (`wandbntqhewnuotujfet`, região São Paulo).

Se as tabelas ainda não existem, abra **SQL Editor** no painel do Supabase, cole o conteúdo de `supabase/migrations/0001_pokehub.sql` e clique em **Run**. O script pode ser rodado de novo sem problema.

O que ele cria:

| Objeto | Para que serve |
|---|---|
| `pokehub_profiles` | apelido e avatar de cada treinador (o apelido é único) |
| `pokehub_scores` | melhor pontuação e número de partidas por jogo |
| `pokehub_leaderboard` | view com a posição de cada treinador em cada jogo |
| `pokehub_create_profile`, `pokehub_update_profile`, `pokehub_submit_score` | únicas formas de gravar dados |

Segurança: qualquer pessoa pode **ler** o ranking, mas ninguém escreve direto nas tabelas. Cada perfil recebe um segredo aleatório que fica só no navegador do jogador. O banco guarda apenas o hash desse segredo e exige o segredo para atualizar o perfil ou enviar pontos. As funções também rejeitam pontuações fora do limite de cada jogo e nunca diminuem um recorde.

## 2. Subir no GitHub

```bash
cd pokehub-site
git init
git add .
git commit -m "POKE HUB"
git branch -M main
git remote add origin https://github.com/<seu-usuario>/pokehub.git
git push -u origin main
```

## 3. Publicar na Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe o repositório `pokehub`.
2. **Framework Preset**: Other. Deixe **Root Directory** vazio (a raiz do repositório). O `vercel.json` já define o comando de build e a pasta `public`.

   Se você apontou o Root Directory para `public`, apague o **Build Command** (deixe vazio). O `public/config.js` já vem pronto no repositório com a URL e a chave publicável, então o site funciona sem build.
3. Em **Environment Variables**, adicione:
   - `SUPABASE_URL` = `https://wandbntqhewnuotujfet.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY` = a chave publicável do projeto (Supabase > Project Settings > API Keys)

   Se você não definir as variáveis, o build usa os valores do projeto pokehub que já estão em `scripts/build-config.mjs`.
4. Clique em **Deploy**.

## Rodar no computador

```bash
npm run dev
```

Abre o site em `http://localhost:3000`.

## Pontuação

- **Batalha**: 100 pontos por Pokémon da CPU nocauteado. Se você vencer, ganha mais 500, mais 150 por Pokémon seu de pé e até 200 pela vida que sobrou.
- **Quem é esse Pokémon?**: maior sequência de acertos.
- **Pokédex**: quantos Pokémon diferentes você já abriu na ficha.

Sem a configuração do Supabase, o site continua funcionando e guarda os recordes só no navegador.
