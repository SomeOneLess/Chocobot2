import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'provocar',
  aliases: ['tease'],
  category: 'nsfw',
  emoji: '😏',
  cost: 100,
  kind: 'nsfw',
});
