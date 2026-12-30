# Project Gym

App de treino: monte a semana de treinos com uma biblioteca de 125 exercícios de musculação (com GIF e passo a passo)
e 12 de cardio (corrida, bicicleta, natação, remo, corda...),
registre os dias treinados e veja no mapa muscular o que já foi trabalhado.

O que dá para fazer:

- **Treinos prontos** (Corpo inteiro, ABC, Superior/Inferior, Empurrar/Puxar/Pernas) para começar em um toque
- **Modo treino** (opcional): um exercício por vez, carga e repetições de cada série, descanso com cronômetro
  e a tela sempre acesa. Quem não quiser usa só o "Já treinei"
- **Evolução por exercício:** gráfico de carga, recorde e sugestão de quando aumentar o peso
- **Corpo e medidas** (opcional): peso, medidas e foto de progresso
- **Meta semanal** com sequência de semanas batidas, e **lembretes** nos dias de treino (app de celular)
- **Cardio** (corrida, esteira, bicicleta, natação, remo, elíptico, corda, escada, tiros): planeja por tempo e
  distância, tem cronômetro opcional no modo treino e mostra a evolução de distância, tempo e ritmo (min/km)
- **Exercícios próprios**, que só a pessoa vê (dá para criar cardio também, como futebol ou dança)
- **Funciona sem internet:** mostra o que já foi carregado e guarda os registros no aparelho até a conexão voltar
- **Esqueci minha senha** com código de 6 números por e-mail

- **Backend:** Django + Django REST Framework (`backend/`)
- **App:** Expo / React Native, roda no celular e no navegador (`frontend/`)
- **Produção:** Vercel (backend com Postgres Neon e fotos no Vercel Blob; app web como PWA instalável)

```
backend/                 API Django (contas, exercícios, planejamento, histórico, mapa muscular)
frontend/                App Expo (telas em src/pages, componentes em src/components)
CREDITOS.md              Licenças das ilustrações dos exercícios e do mapa muscular
```

## Rodar no seu computador

Precisa de Python 3.12+ e Node.js 20+.

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows (no Linux/Mac: source .venv/bin/activate)
pip install -r requirements.txt
python manage.py migrate
python manage.py carregar_biblioteca
python manage.py runserver
```

A API fica em `http://127.0.0.1:8000/api/v1/` e o admin em `http://127.0.0.1:8000/admin/`.
Localmente o banco é o `backend/db.sqlite3` (não vai para o GitHub).
Rode `python manage.py migrate` de novo sempre que baixar uma versão nova do código.

No computador, o e-mail de "Esqueci minha senha" não é enviado: ele aparece no terminal do `runserver`,
com o código.

`carregar_biblioteca` cria ou atualiza os exercícios de `backend/exercises/data/biblioteca.json`.
Pode rodar quantas vezes quiser; rode de novo sempre que esse arquivo mudar.

### App

```bash
cd frontend
npm install
npx expo start --web             # abre no navegador
```

O endereço da API vem de `EXPO_PUBLIC_API_URL` no arquivo `frontend/.env`:

```
EXPO_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
```

### No celular (Expo Go)

1. Rode o backend aceitando conexões da rede: `python manage.py runserver 0.0.0.0:8000`
2. No `.env` do app, troque `127.0.0.1` pelo IP do computador na rede (ex.: `http://192.168.0.10:8000/api/v1`).
3. `npx expo start` e escaneie o QR code com o Expo Go. O celular precisa estar no mesmo Wi-Fi.

### Testes

```bash
cd backend && python manage.py test        # API
cd frontend && npx tsc --noEmit  # tipos do app
```

## Publicar

Cada `git push` na branch `main` publica sozinho na Vercel. Cada projeto só é publicado de novo quando a
pasta dele muda no commit:

| Parte | Projeto na Vercel | Pasta (Root Directory) | Endereço |
| --- | --- | --- | --- |
| Backend | `project-gym-api` | `backend` | https://project-gym-api.vercel.app |
| App web | `project-gym-app` | `frontend` | https://project-gym-app-six.vercel.app |

No build do backend, `backend/vercel_build.py` aplica as migrações no Postgres e atualiza a biblioteca de
exercícios. Os GIFs saem pela CDN da Vercel em `/static/`. O banco local nunca é enviado.

O plano gratuito da Vercel (Hobby) é para uso pessoal, não comercial.

### Variáveis de ambiente do backend (Vercel → project-gym-api → Settings → Environment Variables)

| Variável | Para que serve |
| --- | --- |
| `DJANGO_SECRET_KEY` | chave secreta do Django |
| `DATABASE_URL` | banco Postgres (criada pela integração Neon) |
| `BLOB_STORE_ID` / `BLOB_READ_WRITE_TOKEN` | fotos de perfil (Vercel Blob) |
| `CORS_ALLOWED_ORIGINS` | só com domínio próprio: sites que podem chamar a API (`project-gym-app*.vercel.app` já é liberado) |
| `DJANGO_ALLOWED_HOSTS` | só com domínio próprio: domínios extras aceitos pelo Django |
| `EMAIL_HOST` | servidor SMTP para o "Esqueci minha senha" (ex.: `smtp.gmail.com`). Sem ele, o app avisa que a recuperação de senha não está ativa |
| `EMAIL_HOST_USER` / `EMAIL_HOST_PASSWORD` | login do e-mail. No Gmail, use uma "senha de app" (Conta Google → Segurança → Senhas de app), não a senha normal |
| `EMAIL_PORT` / `EMAIL_USE_TLS` | opcionais (padrão `587` e `true`) |
| `DEFAULT_FROM_EMAIL` | opcional: remetente (padrão: o `EMAIL_HOST_USER`) |

Depois de criar ou mudar uma variável, faça um novo deploy (Deployments → ⋯ → Redeploy) para ela valer.

O endereço da API usado pelo app web fica no `buildCommand` de `frontend/vercel.json`.

## Gerar o app de celular (Expo EAS)

O app de celular é montado nos servidores da Expo pelo EAS, sem precisar instalar Android Studio nem Xcode.
O projeto já vem configurado: o `eas.json` aponta para a API da Vercel e tem os perfis `preview` (APK) e
`production` (lojas).

A Expo passou a chamar o serviço de "Expo Build", mas o comando continua `eas` e o arquivo continua
`eas.json`. O plano grátis tem um limite mensal de builds de Android e de iOS e usa uma fila de prioridade
mais baixa, então o build pode demorar um pouco para começar.

### Preparar (uma vez só)

1. Crie uma conta grátis em [expo.dev](https://expo.dev).
2. No terminal, dentro de `frontend`:

```bash
npm install -g eas-cli
eas login
eas init
```

- `eas login` pede o e-mail e a senha da conta Expo (digite você mesmo no terminal).
- `eas init` liga o projeto à sua conta e grava o ID dele no `app.json`. Faça commit dessa mudança.

### Android: APK para instalar direto no celular

```bash
eas build -p android --profile preview
```

- Se perguntar sobre a chave de assinatura do Android (keystore), responda **Yes** para a Expo criar e guardar.
- No fim aparece um link e um QR code. Abra no celular Android, baixe o APK e instale. O Android pede para
  liberar "instalar apps desconhecidos" para o navegador; é normal.
- Toda mudança no código precisa de um APK novo: rode o mesmo comando e instale por cima.

### Android: Play Store

```bash
eas build -p android --profile production
eas submit -p android
```

O primeiro comando gera o `.aab` que a loja exige e o segundo envia para o Google Play. Precisa de uma conta
Google Play Developer (taxa única de US$ 25). Contas pessoais novas passam por um período de teste fechado
(com testadores) antes de liberar a publicação para todo mundo.

### iPhone: App Store

```bash
eas build -p ios --profile production
eas submit -p ios
```

Envia o app para o TestFlight e depois para a App Store. Precisa do Apple Developer Program (US$ 99 por ano).

Sem pagar a Apple, use a versão web: abra o site no Safari e toque em **Compartilhar → Adicionar à Tela de
Início**. Ela funciona como app, inclusive sem internet; só os lembretes de treino não chegam.

### Atualização automática (sem gerar APK de novo)

Depois que o APK com atualização automática estiver instalado, cada `git push` na `main` que mexe em
`frontend/` publica uma atualização sozinha pelo GitHub Actions (`.github/workflows/app-update.yml`),
usando o EAS Update. O app baixa a versão nova ao abrir e mostra o aviso **"Versão nova do app"** na
tela inicial; tocando em "Atualizar" ela entra na hora. Se não tocar, ela entra na próxima vez que o
app for aberto. A versão web faz o mesmo aviso quando a Vercel publica um deploy novo.

Para funcionar, uma vez só:

1. Crie um token em [expo.dev/settings/access-tokens](https://expo.dev/settings/access-tokens).
2. No GitHub, no repositório: **Settings → Secrets and variables → Actions → New repository secret**,
   com o nome `EXPO_TOKEN` e o token como valor.
3. Gere e instale um APK novo (`eas build -p android --profile preview`). Os APKs antigos não têm a
   atualização automática.

Quando precisa de APK novo mesmo assim: ao instalar uma biblioteca nativa nova, trocar ícone,
nome, permissões ou mudar o `app.json`. O app usa a política `fingerprint`: se a parte nativa mudou,
a atualização não é enviada para o APK antigo (assim ele nunca quebra) e é só gerar outro APK.
O workflow publica no canal `preview` (o do APK). Para builds de loja, troque para `production`.

### Bom saber

- O endereço da API do app de celular fica em `eas.json` e o identificador do app (`com.projectgym.app`) em
  `app.json`. Troque o identificador antes da primeira publicação na loja, se quiser outro; depois não dá mais.
- Os lembretes de treino usam notificações locais (`expo-notifications`) e só funcionam no app de celular,
  não na versão web.
- Os preços e limites da Expo, do Google e da Apple podem mudar; confira nos sites deles antes de pagar.

## Créditos

Ilustrações e instruções dos exercícios adaptadas do Everkinetic (CC BY-SA 4.0) e contornos do mapa
muscular do react-native-body-highlighter (MIT). Detalhes em [CREDITOS.md](CREDITOS.md).
