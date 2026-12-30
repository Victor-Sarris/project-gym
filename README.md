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

# Demonstração 📸

<img width="1080" height="2221" alt="Screenshot_20261230_094538_Project Gym" src="https://github.com/user-attachments/assets/35e6fa55-0d2a-415a-852f-67ba6bae6870" />
---
<img width="1080" height="2221" alt="Screenshot_20261230_094547_Project Gym" src="https://github.com/user-attachments/assets/42ca3231-79e3-434b-8fdd-8f188fa9a52f" />
---
<img width="1080" height="2221" alt="Screenshot_20261230_094553_Project Gym" src="https://github.com/user-attachments/assets/d4c3d99a-6011-4466-8b81-d6de33b53095" />
