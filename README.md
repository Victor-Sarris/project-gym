# Project Gym

App de treino: monte a semana de treinos com uma biblioteca de 125 exercícios (com GIF e passo a passo),
registre os dias treinados e veja no mapa muscular o que já foi trabalhado.

O que dá para fazer:

- **Treinos prontos** (Corpo inteiro, ABC, Superior/Inferior, Empurrar/Puxar/Pernas) para começar em um toque
- **Modo treino** (opcional): um exercício por vez, carga e repetições de cada série, descanso com cronômetro
  e a tela sempre acesa. Quem não quiser usa só o "Já treinei"
- **Evolução por exercício:** gráfico de carga, recorde e sugestão de quando aumentar o peso
- **Corpo e medidas** (opcional): peso, medidas e foto de progresso
- **Meta semanal** com sequência de semanas batidas, e **lembretes** nos dias de treino (app de celular)
- **Exercícios próprios**, que só a pessoa vê
- **Funciona sem internet:** mostra o que já foi carregado e guarda os registros no aparelho até a conexão voltar
- **Esqueci minha senha** com código de 6 números por e-mail

- **Backend:** Django + Django REST Framework (`backend/`)
- **App:** Expo / React Native, roda no celular e no navegador (`frontend/project-gym/`)
- **Produção:** Vercel (backend com Postgres Neon e fotos no Vercel Blob; app web como PWA instalável)

```
backend/                 API Django (contas, exercícios, planejamento, histórico, mapa muscular)
frontend/project-gym/    App Expo (telas em src/pages, componentes em src/components)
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
cd frontend/project-gym
npm install
npx expo start --web             # abre no navegador
```

O endereço da API vem de `EXPO_PUBLIC_API_URL` no arquivo `frontend/project-gym/.env`:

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
cd frontend/project-gym && npx tsc --noEmit  # tipos do app
```

## Publicar

Cada `git push` na branch `main` publica sozinho na Vercel. Cada projeto só é publicado de novo quando a
pasta dele muda no commit:

| Parte | Projeto na Vercel | Pasta (Root Directory) | Endereço |
| --- | --- | --- | --- |
| Backend | `project-gym-api` | `backend` | https://project-gym-api.vercel.app |
| App web | `project-gym-app` | `frontend/project-gym` | https://project-gym-app-six.vercel.app |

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

O endereço da API usado pelo app web fica no `buildCommand` de `frontend/project-gym/vercel.json`.

## App de celular nas lojas (Expo EAS)

Precisa de uma conta Expo (grátis). Na pasta `frontend/project-gym`:

```bash
npm install -g eas-cli
eas login
eas init
```

- **APK para instalar direto no Android:** `eas build -p android --profile preview`
- **Play Store:** `eas build -p android --profile production` e `eas submit -p android` (conta Google Play Developer, US$ 25 uma vez)
- **App Store:** `eas build -p ios --profile production` e `eas submit -p ios` (Apple Developer Program, anual)

O endereço da API do app de celular fica em `eas.json` e o identificador do app (`com.projectgym.app`) em `app.json`.
Os lembretes de treino usam notificações locais (`expo-notifications`) e só funcionam no app de celular, não na versão web.
Troque o identificador antes da primeira publicação na loja, se quiser outro; depois não dá mais.

## Créditos

Ilustrações e instruções dos exercícios adaptadas do Everkinetic (CC BY-SA 4.0) e contornos do mapa
muscular do react-native-body-highlighter (MIT). Detalhes em [CREDITOS.md](CREDITOS.md).
