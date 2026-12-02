import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'strip',
  aliases: ['desvestir', 'striptease'],
  category: 'nsfw',
  emoji: '👗',
  cost: 100,
  kind: 'nsfw',
});
