import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'excitar',
  aliases: ['arouse'],
  category: 'nsfw',
  emoji: '🔥',
  cost: 100,
  kind: 'nsfw',
});
