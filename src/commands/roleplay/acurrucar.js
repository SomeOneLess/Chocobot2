import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'acurrucar',
  aliases: ['cuddle'],
  category: 'roleplay',
  emoji: '🛌',
  cost: 10,
  kind: 'sfw',
});
