import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'someter',
  aliases: ['submit'],
  category: 'nsfw',
  emoji: '⛓️',
  cost: 100,
  kind: 'nsfw',
});
