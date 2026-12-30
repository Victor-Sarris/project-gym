# Project Gym

App de treino: monte a semana de treinos com uma biblioteca de 126 exercícios de musculação (com GIF e passo a passo),
17 de calistenia (pistol, L-sit, prancha, parada de mão...) e 12 de cardio (corrida, bicicleta, natação, remo, corda...),
registre os dias treinados e veja no mapa muscular o que já foi trabalhado.

O que dá para fazer:

- **Treinos prontos** (Corpo inteiro, ABC, Superior/Inferior, Empurrar/Puxar/Pernas, Calistenia) para começar em um toque
- **Modo treino** (opcional): um exercício por vez, carga e repetições de cada série, descanso com cronômetro
  e a tela sempre acesa. Quem não quiser usa só o "Já treinei"
- **Evolução por exercício:** gráfico de carga, recorde e sugestão de quando aumentar o peso
- **Corpo e medidas** (opcional): peso, medidas e foto de progresso
- **Meta semanal** com sequência de semanas batidas, e **lembretes** nos dias de treino (app de celular)
- **Cardio** (corrida, esteira, bicicleta, natação, remo, elíptico, corda, escada, tiros): planeja por tempo e
  distância, tem cronômetro opcional no modo treino e mostra a evolução de distância, tempo e ritmo (min/km)
- **Calistenia:** filtro próprio na biblioteca, carga extra opcional e isometrias por tempo (prancha, L-sit,
  suspensão na barra...) com cronômetro da série no modo treino e evolução do melhor tempo
- **Cores do app:** verde (padrão), vermelho ou azul, escolhidas no Perfil (muda botões, destaques e o mapa muscular)
- **Exercícios próprios**, que só a pessoa vê (dá para criar cardio também, como futebol ou dança)
- **Funciona sem internet:** mostra o que já foi carregado e guarda os registros no aparelho até a conexão voltar
- **Esqueci minha senha** com código de 6 números por e-mail

- **Backend:** Django + Django REST Framework (`backend/`)
- **App:** Expo / React Native, roda no celular e no navegador (`frontend/`)
- **Produção:** Vercel (backend com Postgres Neon e fotos no Vercel Blob; app web como PWA instalável)

```
backend/                 API Django (contas, exercícios, planejamento, histórico, mapa muscular)
frontend/                App Expo (telas em src/pages, componentes em src/components)
CREDITOS.md              Licenças das ilustrações dos exercícios (Everkinetic e Workout Guide) e do mapa muscular
```

# Demonstração 📸

## ![alt text](<Screenshot_20261230_094538_Project Gym.jpg>)

## ![alt text](<Screenshot_20261230_094547_Project Gym.jpg>)

![alt text](<Screenshot_20261230_094553_Project Gym.jpg>)
