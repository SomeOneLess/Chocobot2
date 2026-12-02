import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'ayudar',
  aliases: ['ayudame'],
  category: 'roleplay',
  emoji: '🆘',
  cost: 10,
  kind: 'sfw',
});
