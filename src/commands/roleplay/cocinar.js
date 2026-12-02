import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'cocinar',
  aliases: ['cook'],
  category: 'roleplay',
  emoji: '🍳',
  cost: 10,
  kind: 'sfw',
});
