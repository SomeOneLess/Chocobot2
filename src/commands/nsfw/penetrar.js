import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'penetrar',
  aliases: ['penetrate'],
  category: 'nsfw',
  emoji: '🔞',
  cost: 100,
  kind: 'nsfw',
});
