import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'grunir',
  aliases: ['gruñir', 'growl'],
  category: 'roleplay',
  emoji: '😠',
  cost: 10,
  kind: 'sfw',
});
