import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'manosear',
  aliases: ['grope'],
  category: 'nsfw',
  emoji: '✋',
  cost: 100,
  kind: 'nsfw',
});
