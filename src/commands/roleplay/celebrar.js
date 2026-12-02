import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'celebrar',
  aliases: ['celebrate'],
  category: 'roleplay',
  emoji: '🎉',
  cost: 10,
  kind: 'sfw',
});
