import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'dominar',
  aliases: ['dominate'],
  category: 'nsfw',
  emoji: '⛓️',
  cost: 100,
  kind: 'nsfw',
});
