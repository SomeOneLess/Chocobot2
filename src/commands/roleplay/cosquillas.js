import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'cosquillas',
  aliases: ['tickle'],
  category: 'roleplay',
  emoji: '😆',
  cost: 10,
  kind: 'sfw',
});
