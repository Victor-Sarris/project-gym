# Publicar o Project Gym

Três partes, cada uma no seu lugar:

| Parte | Onde fica | Como publica |
| --- | --- | --- |
| Backend (Django) | Vercel, projeto `project-gym-api` | `publicar-backend.bat` |
| App web | Vercel, projeto `project-gym-app` | `publicar-web.bat` |
| App de celular | Play Store / App Store (via Expo EAS) | comandos `eas` abaixo |

O plano gratuito da Vercel (Hobby) é para uso pessoal, não comercial. Para vender ou usar numa empresa, a Vercel pede o plano Pro.

## 1. Backend

Dê duplo clique em `publicar-backend.bat`. Na primeira vez ele:

1. Faz login na Vercel (abre o navegador).
2. Cria o projeto `project-gym-api`.
3. Gera a chave secreta do Django (`DJANGO_SECRET_KEY`).
4. Cria o banco Postgres gratuito no Neon. **Aqui você aceita os termos do Neon no terminal.**
5. Cria o armazenamento das fotos (Vercel Blob, público).
6. Exporta seus dados locais (usuários, exercícios, planejamento, treinos; sem a conta de teste) e publica.

No build da Vercel, `backend/vercel_build.py` aplica as migrações, importa os dados se o banco estiver vazio
e cria/atualiza a biblioteca de exercícios (125 exercícios com GIF; os GIFs saem pela CDN da Vercel em `/static/`).
Nas próximas vezes o script só publica de novo (os dados de produção não são sobrescritos).

### Variáveis de ambiente (Vercel → projeto → Settings → Environment Variables)

| Variável | Quem cria | Para que serve |
| --- | --- | --- |
| `DJANGO_SECRET_KEY` | o script | chave secreta do Django |
| `DATABASE_URL` | integração Neon | banco Postgres |
| `BLOB_STORE_ID` / `BLOB_READ_WRITE_TOKEN` | Vercel Blob | fotos de perfil |
| `CORS_ALLOWED_ORIGINS` | você, se usar domínio próprio | sites que podem chamar a API (o `project-gym-app*.vercel.app` já é liberado) |
| `DJANGO_ALLOWED_HOSTS` | você, se usar domínio próprio | domínios extras aceitos pelo Django |

O admin do Django fica em `https://SEU-BACKEND/admin/` (mesmo usuário e senha de hoje).

## 2. App web

Confira se o `buildCommand` de `frontend/project-gym/vercel.json` aponta para o endereço do backend (`EXPO_PUBLIC_API_URL=...`) e dê duplo clique em `publicar-web.bat`.

## 3. App de celular (Expo EAS)

Precisa de uma conta Expo (grátis). Na pasta `frontend/project-gym`:

```
npm install -g eas-cli
eas login
eas init
```

- **Instalar no seu Android sem loja (APK):** `eas build -p android --profile preview` — no fim aparece um link para baixar o APK.
- **Play Store:** `eas build -p android --profile production` e depois `eas submit -p android`. Precisa da conta Google Play Developer (US$ 25, uma vez).
- **iPhone:** `eas build -p ios --profile production` e `eas submit -p ios`. Precisa do Apple Developer Program (anual).

O endereço da API do celular fica em `eas.json` (`EXPO_PUBLIC_API_URL`).
O identificador do app é `com.projectgym.app` (em `app.json`). Troque antes da primeira publicação na loja, se quiser outro — depois não dá mais.

## Desenvolvimento local continua igual

`iniciar-backend.bat` e `iniciar-app.bat` usam o SQLite e o `.env` local, sem tocar na produção.
