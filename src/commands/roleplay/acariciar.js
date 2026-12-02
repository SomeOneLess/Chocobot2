import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'acariciar',
  aliases: ['pat', 'mimos'],
  category: 'roleplay',
  emoji: '🥰',
  cost: 10,
  kind: 'sfw',
});
