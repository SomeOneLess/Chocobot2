import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'pellizcar',
  aliases: ['pinch'],
  category: 'roleplay',
  emoji: '🤏',
  cost: 10,
  kind: 'sfw',
});
