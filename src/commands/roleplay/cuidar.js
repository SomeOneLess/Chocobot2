import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'cuidar',
  aliases: ['care'],
  category: 'roleplay',
  emoji: '🩺',
  cost: 10,
  kind: 'sfw',
});
