import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'morder',
  aliases: ['bite'],
  category: 'roleplay',
  emoji: '👄',
  cost: 10,
  kind: 'sfw',
});
