import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'palmear',
  aliases: ['patback'],
  category: 'roleplay',
  emoji: '👋',
  cost: 10,
  kind: 'sfw',
});
