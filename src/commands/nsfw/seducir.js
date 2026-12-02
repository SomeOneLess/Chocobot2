import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'seducir',
  aliases: ['seduce'],
  category: 'nsfw',
  emoji: '💋',
  cost: 100,
  kind: 'nsfw',
});
