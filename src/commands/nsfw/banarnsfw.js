import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'banarnsfw',
  aliases: ['bañarnsfw'],
  category: 'nsfw',
  emoji: '🚿',
  cost: 100,
  kind: 'nsfw',
});
