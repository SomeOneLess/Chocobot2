import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'nalgada',
  aliases: ['spank'],
  category: 'roleplay',
  emoji: '🍑',
  cost: 10,
  kind: 'sfw',
});
