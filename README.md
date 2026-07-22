🚀 Dashboard BoraALi
O painel que mantém a operação rodando liso.

📌 Sobre o Projeto
O Dashboard BoraALi é a central de comando do app de mobilidade. Aqui o administrador vê tudo que acontece na plataforma em tempo real: corridas, motoristas, passageiros, faturamento, avaliações e muito mais.

Não é só um monte de número bonito na tela — é o lugar onde a operação realmente acontece.

🧩 O que tem no painel?
Login seguro — só quem é admin entra. Autenticação com Supabase.

Dashboard principal — os números que importam: corridas hoje, faturamento, motoristas online, tempo médio de entrega.

Lista de corridas — todas as corridas com filtros por status, busca por nome, endereço ou ID. Clique em qualquer uma pra ver rota no mapa, mensagens do chat, itens perdidos e avaliações.

Mapa dos motoristas — mostra onde os motoristas estão online, com rota ativa, última localização e calor de pedidos na região.

Motoristas — gestão completa: aprovar, bloquear, ver métricas e histórico de corridas.

Passageiros — lista de todos os passageiros, com avaliação média, total de corridas, cashback e controle de bloqueio.

Suporte — chamados de motoristas e passageiros organizados por status. O admin pode assumir o chat e resolver o problema.

Notificações push — envia notificações direto pro celular de motoristas ou passageiros que têm token cadastrado.

Relatórios — gráficos de evolução, ranking de motoristas por faturamento, análise de avaliações.

🛠️ Tecnologias que tão aí
Ferramenta	O que faz
React 18	A base do frontend
TypeScript	Código mais seguro e organizado
Tailwind CSS	Estilização rápida e consistente
Supabase	Banco, auth e realtime na veia
Recharts	Gráficos bonitos e funcionais
Lucide React	Ícones leves e personalizáveis
Vite	Build e dev server veloz
Google Maps API	Mapa e rotas em tempo real
Expo Push API	Notificações push no app
🗂️ Como tá organizado o código
text
src/
├── components/          # Tudo que aparece na tela
│   ├── Auth/            # Login
│   ├── Dashboard/       # Cards, gráficos, atividade recente
│   ├── Layout/          # Header e Sidebar
│   ├── Corridas/        # Lista de corridas e detalhes
│   ├── Motoristas/      # Gestão de motoristas
│   ├── Clientes/        # Gestão de passageiros
│   ├── Mapa/            # Mapa dos motoristas
│   ├── Suporte/         # Chamados e chat
│   └── Notifications/   # Push notifications
├── hooks/               # useAuth, useSupabase, hooks de realtime
├── lib/                 # Config do Supabase
├── service/             # adminService com todos os hooks de dados
├── types/               # Tipos TypeScript compartilhados
└── App.tsx              # Ponto de entrada
🗄️ Banco de Dados (Supabase)
As tabelas principais são:

usuarios — todos os usuários, com tipo_usuario (admin, passageiro, motorista) e status

passageiros — perfil do passageiro, avaliação, total de corridas, cashback

motoristas — perfil do motorista, veículo, status de aprovação, online, taxa de aceitação

corridas — corrida com origem/destino, valores, status, avaliações

avaliacoes — avaliações de passageiros e motoristas

mensagens_chat — chat entre motorista e passageiro durante a corrida

notificacoes — notificações enviadas

objetos_perdidos — itens perdidos registrados

chamados_suporte — chamados de suporte

metricas_motorista — métricas diárias de cada motorista

localizacao_motorista_atual — última localização conhecida

🔐 RLS (Row Level Security)
Todas as tabelas têm RLS ativado. O admin tem acesso total, enquanto motoristas e passageiros só veem o que é deles.

⚙️ Como rodar local
bash
# 1. Clona o repositório
git clone ...

# 2. Instala as paradas
npm install

# 3. Cria o arquivo .env com:
VITE_SUPABASE_URL=sua_url_do_supabase
VITE_SUPABASE_ANON_KEY=sua_chave_anon
VITE_GOOGLE_MAPS_API_KEY=sua_chave_do_maps

# 4. Roda o projeto
npm run dev
🚀 Fluxo que o sistema resolve
Corrida do começo ao fim
Passageiro pede uma corrida pelo app

A corrida aparece como solicitada no dashboard

O motorista mais próximo é notificado e aceita → status aceita

Motorista vai até a origem → status em_progresso

Corrida finalizada → status finalizada

Passageiro e motorista se avaliam

Tudo é registrado: métricas, faturamento, histórico

Motorista
Se cadastra pelo app

Admin aprova ou reprova

Pode ficar online/offline

Recebe corridas conforme disponibilidade

Tem métricas: corridas aceitas, finalizadas, canceladas, faturamento

📊 O que dá pra acompanhar em tempo real
Motoristas online no mapa

Corridas em andamento

Faturamento do dia

Avaliações recentes

Novos chamados de suporte

Notificações recebidas

🔔 Notificações Push
O admin pode enviar notificações direto pro celular de:

Passageiros — promoções, avisos, mensagens gerais

Motoristas — comunicados, mudanças operacionais

Só funcionam pra quem já tem token push cadastrado no app.

🐛 Suporte
O sistema tem uma área de suporte onde:

Motoristas abrem chamados sobre corridas, bugs ou pagamentos

O admin vê todos os chamados pendentes

Pode assumir o chat e resolver o problema

O chamado é resolvido e fica no histórico

🤔 Por que esse projeto existe?
O BoraALi é um app de mobilidade urbana. Esse dashboard é a ferramenta que o administrador usa pra ver, controlar e agir sobre tudo que acontece na plataforma.

Sem ele, a operação fica no escuro.

Feito com café, código e ódio de bug. ☕
BoraALi — porque toda cidade merece um app que funciona.