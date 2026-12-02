import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'banar',
  aliases: ['bañar', 'bath'],
  category: 'roleplay',
  emoji: '🛁',
  cost: 10,
  kind: 'sfw',
});
