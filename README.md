# SONORA — sistema de playlists (v1.2)

Esta atualização adiciona playlists reais à biblioteca local do SONORA e integra a reprodução à ordem de cada coleção.

## O que entrou nesta versão

- Criação de playlists com nome, descrição e capa personalizada.
- Edição posterior do nome, descrição e imagem de capa.
- Biblioteca de playlists com quantidade de faixas e duração agregada.
- Adição de várias músicas da biblioteca em uma única operação.
- Remoção de uma faixa de uma playlist sem apagar o arquivo da biblioteca.
- Reordenação por arrastar e soltar e por botões de mover para cima/baixo.
- Reprodução de uma playlist, com próxima/anterior respeitando a ordem daquela playlist.
- Aleatório e repetição aplicados à fila ativa.
- Ao apagar uma faixa da biblioteca, ela também é retirada de todas as playlists — o arquivo original do computador não é apagado.
- Links para as playlists recentes na barra lateral.
- Layout adaptado para desktop, tablet e telas pequenas.

## Persistência e migração

As playlists são armazenadas no mesmo IndexedDB usado pela biblioteca do SONORA. O banco é atualizado automaticamente da versão 2 para a versão 3, adicionando a store `playlists` sem apagar a store `tracks` existente. Os arquivos de áudio continuam locais no navegador. Nenhuma música é enviada para um servidor.

As capas de playlist também ficam no IndexedDB. Imagens de capa devem ter até 12 MB.

## Como aplicar

1. Faça uma cópia da pasta `sonora` antes de atualizar.
2. Feche o servidor de desenvolvimento com `Ctrl + C`.
3. Extraia este ZIP na raiz da pasta `sonora` e permita substituir os arquivos correspondentes.
4. Preserve o seu `package.json`, `package-lock.json` e `node_modules` — esta atualização não adiciona dependências.
5. No terminal CMD, execute `rmdir /s /q .next` para limpar o cache do Next.js (se a pasta não existir, pode ignorar a mensagem).
6. Execute `npm run dev` e abra `http://localhost:3000`.

## Onde encontrar

- Barra lateral: **Playlists**.
- Dentro de uma playlist: **Adicionar faixas**, **Editar**, **Tocar playlist**.
- Para reorganizar: arraste uma faixa ou use as setas de subir/descer.

## Limites desta etapa

- A organização e as capas são salvas no SONORA, não gravadas nas tags internas dos arquivos de áudio.
- A biblioteca e as playlists permanecem neste navegador e neste perfil do navegador. Limpar os dados do site pode apagá-las.
- A reprodução continua usando os arquivos locais importados pelo usuário.

## Validação desta entrega

Os arquivos TypeScript/TSX passaram pela validação sintática e por uma checagem estrutural de tipos com declarações locais de teste; o CSS foi analisado sem erros de sintaxe. O build completo do Next.js precisa ser executado na máquina que contém o `package.json`, as dependências e a configuração reais do usuário.
