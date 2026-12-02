import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'golpear',
  aliases: ['hit', 'punch'],
  category: 'roleplay',
  emoji: '👊',
  cost: 10,
  kind: 'sfw',
});
