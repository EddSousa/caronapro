# Carona Eventos — PRD

## Visão geral
App mobile (React Native + Expo) de **caronas para freelancers de eventos**: técnicos de som, DJs, produtores, fotógrafos, staff que precisam ir/voltar de festivais e eventos corporativos. Estilo Uber/99, dark mode, navegação por arquivo (expo-router).

## Stack
- **Frontend**: Expo SDK 54, expo-router, React Native, @expo/vector-icons (Feather)
- **Backend**: FastAPI + Motor (MongoDB) + WebSockets nativos
- **Idioma**: Português (BR)
- **Auth**: Sem login — usuário simulado (`Você`, demo-user-001)

## Telas implementadas
1. **Home (`/`)** — Saudação, busca, abas de filtro (Hoje / Amanhã / Próximos 10 dias), lista de eventos com imagem, categoria, local, data, número de participantes e botão "Ver caronas".
2. **Evento (`/event/[id]`)** — Hero do evento, dois grandes botões **Oferecer (verde)** e **Procurar (azul)**, toggle de filtro Todos/Oferecendo/Procurando e cards de carona coloridos (verde para motoristas, azul para passageiros) com avatar, rating, local, horário, vagas/preço/local-flexível e CTA contextual.
3. **Criar Carona (`/event/[id]/create-ride?type=driver|passenger`)** — Formulário adaptativo: motorista pede vagas e preço; passageiro pode marcar local flexível. Toggle ida/ida-e-volta, observações.
4. **Chat (`/chat/[rideId]`)** — Conversa em tempo real via WebSocket, resumo da carona, status online/conectando, botão **Confirmar carona** que envia mensagem do sistema e marca a carona como confirmada.

## API
- `GET /api/events?filter=today|tomorrow|next10&q=` — listar eventos
- `GET /api/events/{id}` — detalhe
- `GET /api/rides?event_id=&type=driver|passenger` — caronas do evento
- `GET /api/rides/{id}` — detalhe da carona
- `POST /api/rides` — criar carona (driver ou passenger)
- `GET /api/me` — usuário demo
- `GET /api/chat/{ride_id}/messages` — histórico
- `POST /api/chat/{ride_id}/confirm` — confirmar carona
- `WS /api/ws/chat/{ride_id}` — chat em tempo real

## Diferencial / Smart Business
**"Eventos com poucas caronas" como gatilho de aquisição** — categorizar eventos por densidade de caronas e expor um badge "primeira carona ganha destaque" no card. Aumenta conversão de freelancers a publicarem (rede inicial), reduz fricção e gera efeito de rede em eventos novos.

## Dados de seed
5 eventos brasileiros (Universo Paralello, Rock in Rio, Lollapalooza, Tomorrowland, Festa Junina Corporativa) com 5 caronas (mix driver/passenger) prontas para demo.
