import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'defender',
  aliases: ['defend'],
  category: 'roleplay',
  emoji: '🛡️',
  cost: 10,
  kind: 'sfw',
});
