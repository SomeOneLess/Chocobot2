import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'acompanar',
  aliases: ['acompañar'],
  category: 'roleplay',
  emoji: '🤝',
  cost: 10,
  kind: 'sfw',
});
