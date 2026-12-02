import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'lamer',
  aliases: ['lick'],
  category: 'nsfw',
  emoji: '👅',
  cost: 100,
  kind: 'nsfw',
});
