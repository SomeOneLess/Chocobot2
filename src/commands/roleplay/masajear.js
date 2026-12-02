import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'masajear',
  aliases: ['massage'],
  category: 'roleplay',
  emoji: '💆',
  cost: 10,
  kind: 'sfw',
});
