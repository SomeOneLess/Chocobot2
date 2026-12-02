import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'apoyar',
  aliases: ['support'],
  category: 'roleplay',
  emoji: '💪',
  cost: 10,
  kind: 'sfw',
});
