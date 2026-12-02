import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'mimar',
  aliases: ['pamper'],
  category: 'roleplay',
  emoji: '💕',
  cost: 10,
  kind: 'sfw',
});
