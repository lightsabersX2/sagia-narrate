import { BookmarkItem } from "../types";

export interface DemoStory {
  id: string;
  title: string;
  author: string;
  language: string;
  /** Engine and voice of the recording in public/demo/kokoro/. */
  engine: "kokoro" | "gemini";
  voice: string;
  /** Where the public-domain text came from. */
  source: string;
  content: string;
  bookmarks: { label: string; startsWith: string }[];
}

export const DEMO_STORIES: DemoStory[] = [
  {
    id: "ugly-duckling",
    title: "The Ugly Duckling",
    author: "Hans Christian Andersen",
    language: "English",
    engine: "kokoro",
    voice: "af_heart",
    source: "Translated by Mrs H. B. Paull, Hans Andersen's Fairy Tales, Frederick Warne, London, 1888 edition, via English Wikisource.",
    content: `It was lovely summer weather in the country, and the golden corn, the green oats, and the haystacks piled up in the meadows looked beautiful. The stork walking about on his long red legs chattered in the Egyptian language, which he had learnt from his mother. The corn-fields and meadows were surrounded by large forests, in the midst of which were deep pools. It was, indeed, delightful to walk about in the country. In a sunny spot stood a pleasant old farm-house close by a deep river, and from the house down to the water side grew great burdock leaves, so high, that under the tallest of them a little child could stand upright. The spot was as wild as the centre of a thick wood. In this snug retreat sat a duck on her nest, watching for her young brood to hatch; she was beginning to get tired of her task, for the little ones were a long time coming out of their shells, and she seldom had any visitors. The other ducks liked much better to swim about in the river than to climb the slippery banks, and sit under a burdock leaf, to have a gossip with her. At length one shell cracked, and then another, and from each egg came a living creature that lifted its head and cried, “Peep, peep.” “Quack, quack,” said the mother, and then they all quacked as well as they could, and looked about them on every side at the large green leaves. Their mother allowed them to look as much as they liked, because green is good for the eyes. “How large the world is,” said the young ducks, when they found how much more room they now had than while they were inside the egg-shell. “Do you imagine this is the whole world?” asked the mother; “Wait till you have seen the garden; it stretches far beyond that to the parson’s field, but I have never ventured to such a distance. Are you all out?” she continued, rising; “No, I declare, the largest egg lies there still. I wonder how long this is to last, I am quite tired of it;” and she seated herself again on the nest.

“Well, how are you getting on?” asked an old duck, who paid her a visit.

“One egg is not hatched yet,” said the duck, “it will not break. But just look at all the others, are they not the prettiest little ducklings you ever saw? They are the image of their father, who is so unkind, he never comes to see me.”

“Let me see the egg that will not break,” said the duck; “I have no doubt it is a turkey’s egg. I was persuaded to hatch some once, and after all my care and trouble with the young ones, they were afraid of the water. I quacked and clucked, but all to no purpose. I could not get them to venture in. Let me look at the egg. Yes, that is a turkey’s egg; take my advice, leave it where it is, and teach the other children to swim.”

“I think I will sit on it a little while longer,” said the duck; “as I have sat so long already, a few days will be nothing.”

“Please yourself,” said the old duck, and she went away.

At last the large egg broke, and a young one crept forth, crying, “Peep, peep.” It was very large and ugly. The duck stared at it, and exclaimed, “It is very large, and not at all like the others. I wonder if it really is a turkey. We shall soon find it out, however, when we go to the water. It must go in, if I have to push it myself.”

On the next day the weather was delightful, and the sun shone brightly on the green burdock leaves, so the mother duck took her young brood down to the water, and jumped in with a splash. “Quack, quack,” cried she, and one after another the little ducklings jumped in. The water closed over their heads, but they came up again in an instant, and swam about quite prettily with their legs paddling under them as easily as possible, and the ugly duckling was also in the water swimming with them.

“Oh,” said the mother, “that is not a turkey; how well he uses his legs, and how upright he holds himself! He is my own child, and he is not so very ugly after all if you look at him properly. Quack, quack! come with me now, I will take you into grand society, and introduce you to the farmyard, but you must keep close to me or you may be trodden upon; and, above all, beware of the cat.”

When they reached the farmyard, there was a great disturbance, two families were fighting for an eel’s head, which, after all, was carried off by the cat. “See, children, that is the way of the world,” said the mother duck, whetting her beak, for she would have liked the eel’s head herself. “Come, now, use your legs, and let me see how well you can behave. You must bow your heads prettily to that old duck yonder; she is the highest born of them all, and has Spanish blood, therefore she is well off. Don’t you see she has a red flag tied to her leg, which is something very grand, and a great honor for a duck; it shows that every one is anxious not to lose her, as she can be recognized both by man and beast. Come, now, don’t turn your toes, a well-bred duckling spreads his feet wide apart, just like his father and mother, in this way; now bend your neck, and say ‘Quack.’”

The ducklings did as they were bid, but the other duck stared, and said, “Look, here comes another brood, as if there were not enough of us already! and what a queer looking object one of them is; we don’t want him here,” and then one flew out and bit him in the neck.

“Let him alone,” said the mother; “he is not doing any harm.”

“Yes, but he is so big and ugly,” said the spiteful duck “and therefore he must be turned out.”

“The others are very pretty children,” said the old duck, with the rag on her leg, “all but that one; I wish his mother could improve him a little.”

“That is impossible, your grace,” replied the mother; “he is not pretty; but he has a very good disposition, and swims as well or even better than the others. I think he will grow up pretty, and perhaps be smaller; he has remained too long in the egg, and therefore his figure is not properly formed;” and then she stroked his neck and smoothed the feathers, saying, “It is a drake, and therefore not of so much consequence. I think he will grow up strong, and able to take care of himself.”

“The other ducklings are graceful enough,” said the old duck. “Now make yourself at home, and if you can find an eel’s head, you can bring it to me.”

And so they made themselves comfortable; but the poor duckling, who had crept out of his shell last of all, and looked so ugly, was bitten and pushed and made fun of, not only by the ducks, but by all the poultry. “He is too big,” they all said, and the turkey cock, who had been born into the world with spurs, and fancied himself really an emperor, puffed himself out like a vessel in full sail, and flew at the duckling, and became quite red in the head with passion, so that the poor little thing did not know where to go, and was quite miserable because he was so ugly and laughed at by the whole farmyard. So it went on from day to day till it got worse and worse. The poor duckling was driven about by every one; even his brothers and sisters were unkind to him, and would say, “Ah, you ugly creature, I wish

the cat would get you,” and his mother said she wished he had never been born. The ducks pecked him, the chickens beat him, and the girl who fed the poultry kicked him with her feet. So at last he ran away, frightening the little birds in the hedge as he flew over the palings.

“They are afraid of me, because I am ugly,” he said. So he closed his eyes, and flew still farther, until he came out on a large moor, inhabited by wild ducks. Here he remained the whole night, feeling very tired and sorrowful.

In the morning, when the wild ducks rose in the air, they stared at their new comrade. “What sort of a duck are you?” they all said, coming round him.

He bowed to them, and was as polite as he could be, but he did not reply to their question. “You are exceedingly ugly,” said the wild ducks, “but that will not matter if you do not want to marry one of our family.”

Poor thing! he had no thoughts of marriage; all he wanted was permission to lie among the rushes, and drink some of the water on the moor. After he had been on the moor two days, there came two wild geese, or rather goslins, for they had not been out of the egg long, and were very saucy. “Listen, friend,” said one of them to the duckling, “you are so ugly, that we like you very well. Will you go with us, and become a bird of passage? Not far from here is another moor, in which there are some pretty wild geese, all unmarried. It is a chance for you to get a wife; you may be lucky, ugly as you are.”

“Pop, pop,” sounded in the air, and the two wild geese fell dead among the rushes, and the water was tinged with blood. “Pop, pop,” echoed far and wide in the distance, and whole flocks of wild geese rose up from the rushes. The sound continued from every direction, for the sportsmen surrounded the moor, and some were even seated on branches of trees, overlooking the rushes. The blue smoke from the guns rose like clouds over the dark trees, and as it floated away across the water, a number of sporting dogs bounded in among the rushes, which bent beneath them wherever they went. How they terrified the poor duckling! He turned away his head to hide it under his wing, and at the same moment a large terrible dog passed quite near him. His jaws were open, his tongue hung from his mouth, and his eyes glared fearfully. He thrust his nose close to the duckling, showing his sharp teeth, and then, “splash, splash,” he went into the water without touching him. “Oh,” sighed the duckling, “how thankful I am for being so ugly; even a dog will not bite me.” And so he lay quite still, while the shot rattled through the rushes, and gun after gun was fired over him. It was late in the day before all became quiet, but even then the poor young thing did not dare to move. He waited quietly for several hours, and then, after looking carefully around him, hastened away from the moor as fast as he could. He ran over field and meadow till a storm arose, and he could hardly struggle against it. Towards evening, he reached a poor little cottage that seemed ready to fall, and only remained standing because it could not decide on which side to fall first. The storm continued so violent, that the duckling could go no farther; he sat down by the cottage, and then he noticed that the door was not quite closed in consequence of one of the hinges having given way. There was therefore a narrow opening near the bottom large enough for him to slip through, which he did very quietly, and got a shelter for the night. A woman, a tom cat, and a hen lived in this cottage. The tom cat, whom the mistress called, “My little son,” was a great favourite; he could raise his back, and purr, and could even throw out sparks from his fur if it were stroked the wrong way. The hen had very short legs, so she was called “Chickie short legs.” She laid good eggs, and her mistress loved her as if she had been her own child. In the morning, the strange visitor was discovered, and the tom cat began to purr, and the hen to cluck.

“What is that noise about?” said the old woman, looking round the room, but her sight was not very good; therefore, when she saw the duckling she thought it must be a fat duck, that had strayed from home. “Oh what a prize!” she exclaimed, “I hope it is not a drake, for then I shall have some duck’s eggs. I must wait and see.” So the duckling was allowed to remain on trial for three weeks, but there were no eggs. Now the tom cat was the master of the house, and the hen was mistress, and they always said, “We and the world,” for they believed themselves to be half the world, and the better half too. The duckling thought that others might hold a different opinion on the subject, but the hen would not listen to such doubts. “Can you lay eggs?” she asked. “No.” “Then have the goodness to hold your tongue.” “Can you raise your back, or purr, or throw out sparks?” said the tom cat. “No.” “Then you have no right to express an opinion when sensible people are speaking.” So the duckling sat in a corner, feeling very low spirited, till the sunshine and the fresh air came into the room through the open door, and then he began to feel such a great longing for a swim on the water, that he could not help telling the hen.

“What an absurd idea,” said the hen. “You have nothing else to do, therefore you have foolish fancies. If you could purr or lay eggs, they would pass away.”

“But it is so delightful to swim about on the water,” said the duckling, “and so refreshing to feel it close over your head, while you dive down to the bottom.”

“Delightful, indeed!” said the hen, “why you must be crazy! Ask the cat, he is the cleverest animal I know, ask him how he would like to swim about on the water, or to dive under it, for I will not speak of my own opinion; ask our mistress, the old woman—there is no one in the world more clever than she is. Do you think she would like to swim, or to let the water close over her head?”

“You don’t understand me,” said the duckling.

“We don’t understand you? Who can understand you, I wonder? Do you consider yourself more clever than the cat, or the old woman? I will say nothing of myself. Don’t imagine such nonsense, child, and thank your good fortune that you have been received here. Are you not in a warm room, and in society from which you may learn something. But you are a chatterer, and your company is not very agreeable. Believe me, I speak only for your own good. I may tell you unpleasant truths, but that is a proof of my friendship. I advise you, therefore, to lay eggs, and learn to purr as quickly as possible.”

“I believe I must go out into the world again,” said the duckling.

“Yes, do,” said the hen. So the duckling left the cottage, and soon found water on which it could swim and dive, but was avoided by all other animals, because of its ugly appearance. Autumn came, and the leaves in the forest turned to orange and gold. Then, as winter approached, the wind caught them as they fell and whirled them in the cold air. The clouds, heavy with hail and snow-flakes, hung low in the sky, and the raven stood on the ferns crying, “Croak, croak.” It made one shiver with cold to look at him. All this was very sad for the poor little duckling. One evening, just as the sun set amid radiant clouds, there came a large flock of beautiful birds out of the bushes. The duckling had never seen any like them before. They were swans, and they curved their graceful necks, while their soft plumage shown with dazzling whiteness. They uttered a singular cry, as they spread their glorious wings and flew away from those cold regions to warmer countries across the sea. As they mounted higher and higher in the air, the ugly little duckling felt quite a strange sensation as he watched them. He whirled himself in the water like a wheel, stretched out his neck towards them, and uttered a cry so strange that it frightened himself. Could he ever forget those beautiful, happy birds; and when at last they were out of his sight, he dived under the water, and rose again almost beside himself with excitement. He knew not the names of these birds, nor where they had flown, but he felt towards them as he had never felt for any other bird in the world. He was not envious of these beautiful creatures, but wished to be as lovely as they. Poor ugly creature, how gladly he would have lived even with the ducks had they only given him encouragement. The winter grew colder and colder; he was obliged to swim about on the water to keep it from freezing, but every night the space on which he swam became smaller and smaller. At length it froze so hard that the ice in the water crackled as he moved, and the duckling had to paddle with his legs as well as he could, to keep the space from closing up. He became exhausted at last, and lay still and helpless, frozen fast in the ice.

Early in the morning, a peasant, who was passing by, saw what had happened. He broke the ice in pieces with his wooden shoe, and carried the duckling home to his wife. The warmth revived the poor little creature. But when the children wanted to play with him, the duckling thought they would do him some harm; so he started up in terror, fluttered into the milk-pan, and splashed the milk about the room. Then the woman clapped her hands, which frightened him still more. He flew first into the butter-cask, then into the meal-tub, and out again. What a condition he was in! The woman screamed, and struck at him with the tongs; the children laughed and screamed, and tumbled over each other, in their efforts to catch him; but luckily he escaped. The door stood open; the poor creature could just manage to slip out among the bushes, and lie down quite exhausted in the newly fallen snow.

It would be very sad, were I to relate all the misery and privations which the poor little duckling endured during the hard winter; but when it had passed, he found himself lying one morning in a moor, amongst the rushes. He felt the warm sun shining, and heard the lark singing, and saw that all around was beautiful spring. Then the young bird felt that his wings were strong, as he flapped them against his sides, and rose high into the air. They bore him onwards, until he found himself in a large garden, before he well knew how it had happened. The apple-trees were in full blossom, and the fragrant elders bent their long green branches down to the stream which wound round a smooth lawn. Everything looked beautiful, in the freshness of early spring. From a thicket close by came three beautiful white swans, rustling their feathers, and swimming lightly over the smooth water. The duckling remembered the lovely birds, and felt more strangely unhappy than ever.

“I will fly to those royal birds,” he exclaimed, “and they will kill me, because I am so ugly, and dare to approach them; but it does not matter; better be killed by them than pecked by the ducks, beaten by the hens, pushed about by the maiden who feeds the poultry, or starved with hunger in the winter.”

Then he flew to the water, and swam towards the beautiful swans. The moment they espied the stranger, they rushed to meet him with outstretched wings.

“Kill me,” said the poor bird; and he bent his head down to the surface of the water, and awaited death.

But what did he see in the clear stream below? His own image; no longer a dark, gray bird, ugly and disagreeable to look at, but a graceful and beautiful swan. To be born in a duck’s nest, in a farmyard, is of no consequence to a bird, if it is hatched from a swan’s egg. He now felt glad at having suffered sorrow and trouble, because it enabled him to enjoy so much better all the pleasure and happiness around him; for the great swans swam round the new-comer, and stroked his neck with their beaks, as a welcome. Into the garden presently came some little children, and threw bread and cake into the water.

“See,” cried the youngest, “there is a new one;” and the rest were delighted, and ran to their father and mother, dancing and clapping their hands, and shouting joyously, “There is another swan come; a new one has arrived.”

Then they threw more bread and cake into the water, and said, “The new one is the most beautiful of all; he is so young and pretty.” And the old swans bowed their heads before him.

Then he felt quite ashamed, and hid his head under his wing; for he did not know what to do, he was so happy, and yet not at all proud. He had been persecuted and despised for his ugliness, and now he heard them say he was the most beautiful of all the birds. Even the elder-tree bent down its bows into the water before him, and the sun shone warm and bright. Then he rustled his feathers, curved his slender neck, and cried joyfully, from the depths of his heart, “I never dreamed of such happiness as this, while I was an ugly duckling.”`,
    bookmarks: [
      { label: "Opening", startsWith: "It was lovely summer weather" },
      { label: "The large egg hatches", startsWith: "At last the large egg broke" },
      { label: "Autumn and winter", startsWith: "Autumn came" },
      { label: "Spring returns", startsWith: "It would be very sad, were I to relate" },
    ],
  },
  {
    id: "happy-prince",
    title: "The Happy Prince",
    author: "Oscar Wilde",
    language: "English",
    engine: "kokoro",
    voice: "bm_george",
    source: "The Happy Prince and Other Tales, David Nutt, London 1888.",
    content: `High above the city, on a tall column, stood the statue of the Happy Prince. He was gilded all over with thin leaves of fine gold, for eyes he had two bright sapphires, and a large red ruby glowed on his sword-hilt.

He was very much admired indeed. “He is as beautiful as a weathercock,” remarked one of the Town Councillors who wished to gain a reputation for having artistic tastes; “only not quite so useful,” he added, fearing lest people should think him unpractical, which he really was not.

“Why can’t you be like the Happy Prince?” asked a sensible mother of her little boy who was crying for the moon. “The Happy Prince never dreams of crying for anything.”

“I am glad there is some one in the world who is quite happy,” muttered a disappointed man as he gazed at the wonderful statue.

“He looks just like an angel,” said the Charity Children as they came out of the cathedral in their bright scarlet cloaks and their clean white pinafores.

“How do you know?” said the Mathematical Master, “you have never seen one.”

“Ah! but we have, in our dreams,” answered the children; and the Mathematical Master frowned and looked very severe, for he did not approve of children dreaming.

One night there flew over the city a little Swallow. His friends had gone away to Egypt six weeks before, but he had stayed behind, for he was in love with the most beautiful Reed. He had met her early in the spring as he was flying down the river after a big yellow moth, and had been so attracted by her slender waist that he had stopped to talk to her.

“Shall I love you?” said the Swallow, who liked to come to the point at once, and the Reed made him a low bow. So he flew round and round her, touching the water with his wings, and making silver ripples. This was his courtship, and it lasted all through the summer.

“It is a ridiculous attachment,” twittered the other Swallows; “she has no money, and far too many relations”; and indeed the river was quite full of Reeds. Then, when the autumn came they all flew away.

After they had gone he felt lonely, and began to tire of his lady-love. “She has no conversation,” he said, “and I am afraid that she is a coquette, for she is always flirting with the wind.” And certainly, whenever the wind blew, the Reed made the most graceful curtseys. “I admit that she is domestic,” he continued, “but I love travelling, and my wife, consequently, should love travelling also.”

“Will you come away with me?” he said finally to her; but the Reed shook her head, she was so attached to her home.

“You have been trifling with me,” he cried. “I am off to the Pyramids. Good-bye!” and he flew away.

All day long he flew, and at night-time he arrived at the city. “Where shall I put up?” he said; “I hope the town has made preparations.”

Then he saw the statue on the tall column.

“I will put up there,” he cried; “it is a fine position, with plenty of fresh air.” So he alighted just between the feet of the Happy Prince.

“I have a golden bedroom,” he said softly to himself as he looked round, and he prepared to go to sleep; but just as he was putting his head under his wing a large drop of water fell on him. “What a curious thing!” he cried; “there is not a single cloud in the sky, the stars are quite clear and bright, and yet it is raining. The climate in the north of Europe is really dreadful. The Reed used to like the rain, but that was merely her selfishness.”

Then another drop fell.

“What is the use of a statue if it cannot keep the rain off?” he said; “I must look for a good chimney-pot,” and he determined to fly away.

But before he had opened his wings, a third drop fell, and he looked up, and saw—Ah! what did he see?

The eyes of the Happy Prince were filled with tears, and tears were running down his golden cheeks. His face was so beautiful in the moonlight that the little Swallow was filled with pity.

“Who are you?” he said.

“I am the Happy Prince.”

“Why are you weeping then?” asked the Swallow; “you have quite drenched me.”

“When I was alive and had a human heart,” answered the statue, “I did not know what tears were, for I lived in the Palace of Sans-Souci, where sorrow is not allowed to enter. In the daytime I played with my companions in the garden, and in the evening I led the dance in the Great Hall. Round the garden ran a very lofty wall, but I never cared to ask what lay beyond it, everything about me was so beautiful. My courtiers called me the Happy Prince, and happy indeed I was, if pleasure be happiness. So I lived, and so I died. And now that I am dead they have set me up here so high that I can see all the ugliness and all the misery of my city, and though my heart is made of lead yet I cannot chose but weep.”

“What! is he not solid gold?” said the Swallow to himself. He was too polite to make any personal remarks out loud.

“Far away,” continued the statue in a low musical voice, “far away in a little street there is a poor house. One of the windows is open, and through it I can see a woman seated at a table. Her face is thin and worn, and she has coarse, red hands, all pricked by the needle, for she is a seamstress. She is embroidering passion-flowers on a satin gown for the loveliest of the Queen’s maids-of-honour to wear at the next Court-ball. In a bed in the corner of the room her little boy is lying ill. He has a fever, and is asking for oranges. His mother has nothing to give him but river water, so he is crying. Swallow, Swallow, little Swallow, will you not bring her the ruby out of my sword-hilt? My feet are fastened to this pedestal and I cannot move.”

“I am waited for in Egypt,” said the Swallow. “My friends are flying up and down the Nile, and talking to the large lotus-flowers. Soon they will go to sleep in the tomb of the great King. The King is there himself in his painted coffin. He is wrapped in yellow linen, and embalmed with spices. Round his neck is a chain of pale green jade, and his hands are like withered leaves.”

“Swallow, Swallow, little Swallow,” said the Prince, “will you not stay with me for one night, and be my messenger? The boy is so thirsty, and the mother so sad.”

“I don’t think I like boys,” answered the Swallow. “Last summer, when I was staying on the river, there were two rude boys, the miller’s sons, who were always throwing stones at me. They never hit me, of course; we swallows fly far too well for that, and besides, I come of a family famous for its agility; but still, it was a mark of disrespect.”

But the Happy Prince looked so sad that the little Swallow was sorry. “It is very cold here,” he said; “but I will stay with you for one night, and be your messenger.”

“Thank you, little Swallow,” said the Prince.

So the Swallow picked out the great ruby from the Prince’s sword, and flew away with it in his beak over the roofs of the town.

He passed by the cathedral tower, where the white marble angels were sculptured. He passed by the palace and heard the sound of dancing. A beautiful girl came out on the balcony with her lover. “How wonderful the stars are,” he said to her, “and how wonderful is the power of love!”

“I hope my dress will be ready in time for the State-ball,” she answered; “I have ordered passion-flowers to be embroidered on it; but the seamstresses are so lazy.”

He passed over the river, and saw the lanterns hanging to the masts of the ships. He passed over the Ghetto, and saw the old Jews bargaining with each other, and weighing out money in copper scales. At last he came to the poor house and looked in. The boy was tossing feverishly on his bed, and the mother had fallen asleep, she was so tired. In he hopped, and laid the great ruby on the table beside the woman’s thimble. Then he flew gently round the bed, fanning the boy’s forehead with his wings. “How cool I feel,” said the boy, “I must be getting better”; and he sank into a delicious slumber.

Then the Swallow flew back to the Happy Prince, and told him what he had done. “It is curious,” he remarked, “but I feel quite warm now, although it is so cold.”

“That is because you have done a good action,” said the Prince. And the little Swallow began to think, and then he fell asleep. Thinking always made him sleepy.

When day broke he flew down to the river and had a bath. “What a remarkable phenomenon,” said the Professor of Ornithology as he was passing over the bridge. “A swallow in winter!” And he wrote a long letter about it to the local newspaper. Every one quoted it, it was full of so many words that they could not understand.

“To-night I go to Egypt,” said the Swallow, and he was in high spirits at the prospect. He visited all the public monuments, and sat a long time on top of the church steeple. Wherever he went the Sparrows chirruped, and said to each other, “What a distinguished stranger!” so he enjoyed himself very much.

When the moon rose he flew back to the Happy Prince. “Have you any commissions for Egypt?” he cried; “I am just starting.”

“Swallow, Swallow, little Swallow,” said the Prince, “will you not stay with me one night longer?”

“I am waited for in Egypt,” answered the Swallow. “To-morrow my friends will fly up to the Second Cataract. The river-horse couches there among the bulrushes, and on a great granite throne sits the God Memnon. All night long he watches the stars, and when the morning star shines he utters one cry of joy, and then he is silent. At noon the yellow lions come down to the water’s edge to drink. They have eyes like green beryls, and their roar is louder than the roar of the cataract.”

“Swallow, Swallow, little Swallow,” said the Prince, “far away across the city I see a young man in a garret. He is leaning over a desk covered with papers, and in a tumbler by his side there is a bunch of withered violets. His hair is brown and crisp, and his lips are red as a pomegranate, and he has large and dreamy eyes. He is trying to finish a play for the Director of the Theatre, but he is too cold to write any more. There is no fire in the grate, and hunger has made him faint.”

“I will wait with you one night longer,” said the Swallow, who really had a good heart. “Shall I take him another ruby?”

“Alas! I have no ruby now,” said the Prince; “my eyes are all that I have left. They are made of rare sapphires, which were brought out of India a thousand years ago. Pluck out one of them and take it to him. He will sell it to the jeweller, and buy food and firewood, and finish his play.”

“Dear Prince,” said the Swallow, “I cannot do that”; and he began to weep.

“Swallow, Swallow, little Swallow,” said the Prince, “do as I command you.”

So the Swallow plucked out the Prince’s eye, and flew away to the student’s garret. It was easy enough to get in, as there was a hole in the roof. Through this he darted, and came into the room. The young man had his head buried in his hands, so he did not hear the flutter of the bird’s wings, and when he looked up he found the beautiful sapphire lying on the withered violets.

“I am beginning to be appreciated,” he cried; “this is from some great admirer. Now I can finish my play,” and he looked quite happy.

The next day the Swallow flew down to the harbour. He sat on the mast of a large vessel and watched the sailors hauling big chests out of the hold with ropes. “Heave a-hoy!” they shouted as each chest came up. “I am going to Egypt”! cried the Swallow, but nobody minded, and when the moon rose he flew back to the Happy Prince.

“I am come to bid you good-bye,” he cried.

“Swallow, Swallow, little Swallow,” said the Prince, “will you not stay with me one night longer?”

“It is winter,” answered the Swallow, “and the chill snow will soon be here. In Egypt the sun is warm on the green palm-trees, and the crocodiles lie in the mud and look lazily about them. My companions are building a nest in the Temple of Baalbec, and the pink and white doves are watching them, and cooing to each other. Dear Prince, I must leave you, but I will never forget you, and next spring I will bring you back two beautiful jewels in place of those you have given away. The ruby shall be redder than a red rose, and the sapphire shall be as blue as the great sea.”

“In the square below,” said the Happy Prince, “there stands a little match-girl. She has let her matches fall in the gutter, and they are all spoiled. Her father will beat her if she does not bring home some money, and she is crying. She has no shoes or stockings, and her little head is bare. Pluck out my other eye, and give it to her, and her father will not beat her.”

“I will stay with you one night longer,” said the Swallow, “but I cannot pluck out your eye. You would be quite blind then.”

“Swallow, Swallow, little Swallow,” said the Prince, “do as I command you.”

So he plucked out the Prince’s other eye, and darted down with it. He swooped past the match-girl, and slipped the jewel into the palm of her hand. “What a lovely bit of glass,” cried the little girl; and she ran home, laughing.

Then the Swallow came back to the Prince. “You are blind now,” he said, “so I will stay with you always.”

“No, little Swallow,” said the poor Prince, “you must go away to Egypt.”

“I will stay with you always,” said the Swallow, and he slept at the Prince’s feet.

All the next day he sat on the Prince’s shoulder, and told him stories of what he had seen in strange lands. He told him of the red ibises, who stand in long rows on the banks of the Nile, and catch gold-fish in their beaks; of the Sphinx, who is as old as the world itself, and lives in the desert, and knows everything; of the merchants, who walk slowly by the side of their camels, and carry amber beads in their hands; of the King of the Mountains of the Moon, who is as black as ebony, and worships a large crystal; of the great green snake that sleeps in a palm-tree, and has twenty priests to feed it with honey-cakes; and of the pygmies who sail over a big lake on large flat leaves, and are always at war with the butterflies.

“Dear little Swallow,” said the Prince, “you tell me of marvellous things, but more marvellous than anything is the suffering of men and of women. There is no Mystery so great as Misery. Fly over my city, little Swallow, and tell me what you see there.”

So the Swallow flew over the great city, and saw the rich making merry in their beautiful houses, while the beggars were sitting at the gates. He flew into dark lanes, and saw the white faces of starving children looking out listlessly at the black streets. Under the archway of a bridge two little boys were lying in one another’s arms to try and keep themselves warm. “How hungry we are!” they said. “You must not lie here,” shouted the Watchman, and they wandered out into the rain.

Then he flew back and told the Prince what he had seen.

“I am covered with fine gold,” said the Prince, “you must take it off, leaf by leaf, and give it to my poor; the living always think that gold can make them happy.”

Leaf after leaf of the fine gold the Swallow picked off, till the Happy Prince looked quite dull and grey. Leaf after leaf of the fine gold he brought to the poor, and the children’s faces grew rosier, and they laughed and played games in the street. “We have bread now!” they cried.

Then the snow came, and after the snow came the frost. The streets looked as if they were made of silver, they were so bright and glistening; long icicles like crystal daggers hung down from the eaves of the houses, everybody went about in furs, and the little boys wore scarlet caps and skated on the ice.

The poor little Swallow grew colder and colder, but he would not leave the Prince, he loved him too well. He picked up crumbs outside the baker’s door when the baker was not looking and tried to keep himself warm by flapping his wings.

But at last he knew that he was going to die. He had just strength to fly up to the Prince’s shoulder once more. “Good-bye, dear Prince!” he murmured, “will you let me kiss your hand?”

“I am glad that you are going to Egypt at last, little Swallow,” said the Prince, “you have stayed too long here; but you must kiss me on the lips, for I love you.”

“It is not to Egypt that I am going,” said the Swallow. “I am going to the House of Death. Death is the brother of Sleep, is he not?”

And he kissed the Happy Prince on the lips, and fell down dead at his feet.

At that moment a curious crack sounded inside the statue, as if something had broken. The fact is that the leaden heart had snapped right in two. It certainly was a dreadfully hard frost.

Early the next morning the Mayor was walking in the square below in company with the Town Councillors. As they passed the column he looked up at the statue: “Dear me! how shabby the Happy Prince looks!” he said.

“How shabby indeed!” cried the Town Councillors, who always agreed with the Mayor; and they went up to look at it.

“The ruby has fallen out of his sword, his eyes are gone, and he is golden no longer,” said the Mayor in fact, “he is little better than a beggar!”

“Little better than a beggar,” said the Town Councillors.

“And here is actually a dead bird at his feet!” continued the Mayor. “We must really issue a proclamation that birds are not to be allowed to die here.” And the Town Clerk made a note of the suggestion.

So they pulled down the statue of the Happy Prince. “As he is no longer beautiful he is no longer useful,” said the Art Professor at the University.

Then they melted the statue in a furnace, and the Mayor held a meeting of the Corporation to decide what was to be done with the metal. “We must have another statue, of course,” he said, “and it shall be a statue of myself.”

“Of myself,” said each of the Town Councillors, and they quarrelled. When I last heard of them they were quarrelling still.

“What a strange thing!” said the overseer of the workmen at the foundry. “This broken lead heart will not melt in the furnace. We must throw it away.” So they threw it on a dust-heap where the dead Swallow was also lying.

“Bring me the two most precious things in the city,” said God to one of His Angels; and the Angel brought Him the leaden heart and the dead bird.

“You have rightly chosen,” said God, “for in my garden of Paradise this little bird shall sing for evermore, and in my city of gold the Happy Prince shall praise me.”`,
    bookmarks: [
      { label: "Opening", startsWith: "High above the city" },
      { label: "The Swallow arrives", startsWith: "One night there flew over the city a little Swallow." },
    ],
  },
  {
    id: "petit-chaperon-rouge",
    title: "Le petit Chaperon rouge",
    author: "Charles Perrault",
    language: "French",
    engine: "kokoro",
    voice: "ff_siwis",
    source: "Les Contes de Perrault (1697), edited by Pierre Féron, Casterman 1902, via French Wikisource.",
    content: `Il était une fois une petite fille de village, la plus éveillée qu’on eût su voir : sa mère en était folle, et sa mère-grand plus folle encore. Cette bonne femme lui fit faire un petit chaperon rouge qui lui seyait si bien, que partout on l’appelait le petit Chaperon rouge.

Un jour, sa mère ayant cuit et fait des galettes, lui dit : « Va voir comment se porte ta mère-grand, car on m’a dit qu’elle était malade. Porte-lui une galette et ce petit pot de beurre. »

Le petit Chaperon rouge partit aussitôt pour aller chez sa mère-grand, qui demeurait dans un autre village. En passant dans un bois, elle rencontra compère le Loup, qui eut bien envie de la manger ; mais il n’osa, à cause de quelques bûcherons qui étaient dans la forêt. Il lui demanda où elle allait. La pauvre enfant, qui ne savait pas qu’il était dangereux de s’arrêter à écouter un loup, lui dit : Je vais voir ma mère-grand, et lui porter une galette, avec un petit pot de beurre, que ma mère lui envoie. — Demeure-t-elle bien loin ? lui dit le loup. — Oh ! oui, dit le petit Chaperon rouge ; c’est par delà le moulin que vous voyez tout là-bas, à la première maison du village. — Eh bien ! dit le Loup, je veux l’aller voir aussi : je m’y en vais par ce chemin-ci, et toi par ce chemin-là ; et nous verrons à qui plus tôt y sera.

Le Loup se mit à courir de toute sa force par le chemin qui était le plus court, et la petite fille s’en alla par le chemin le plus long, s’amusant à cueillir des noisettes, à courir après des papillons, et à faire des bouquets des petites fleurs qu’elle rencontrait.

Le Loup ne fut pas longtemps à arriver à la maison de la mère-grand ; il heurte : toc, toc. — Qui est là ? — C’est votre fille, le petit Chaperon rouge, dit le Loup en contrefaisant sa voix, qui vous apporte une galette et un petit pot de beurre, que ma mère vous envoie. — La bonne mère-grand, qui était dans son lit, à cause qu’elle se trouvait un peu mal, lui cria : Tire la chevillette, la bobinette cherra. — Le Loup tira la chevillette, et la porte s’ouvrit. Il se jeta sur la bonne femme, et la dévora en moins de rien, car il y avait plus de trois jours qu’il n’avait mangé.

Ensuite il ferma la porte, et s’alla coucher dans le lit de la mère-grand, en attendant le petit Chaperon rouge, qui, quelque temps après, vint heurter à la porte : toc, toc. — Qui est là ? — Le petit Chaperon rouge, qui entendit la grosse voix du Loup, eut peur d’abord, mais, croyant que sa mère-grand était enrhumée, répondit : C’est votre fille, le petit Chaperon rouge, qui vous apporte une galette et un petit pot de beurre, que ma mère vous envoie. — Le Loup lui cria en adoucissant un peu sa voix : Tire la chevillette, la bobinette cherra. — Le petit Chaperon rouge tira la chevillette, et la porte s’ouvrit.

Le Loup, la voyant entrer, lui dit en se cachant dans le lit, sous la couverture : Mets la galette et le petit pot de beurre sur la huche, et viens te coucher avec moi. Le petit Chaperon rouge se déshabille, et va se mettre dans le lit, où elle fut bien étonnée de voir comment sa mère-grand était faite en son déshabillé. — Elle lui dit : Ma mère-grand, que vous avez de grands bras ! — C’est pour mieux t’embrasser, ma fille ! — Ma mère-grand, que vous avez de grandes jambes ! — C’est pour mieux courir, mon enfant ! — Ma mère-grand, que vous avez de grandes oreilles ! — C’est pour mieux écouter, mon enfant ! — Ma mère-grand, que vous avez de grands yeux ! — C’est pour mieux te voir, mon enfant ! — Ma mère-grand, que vous avez de grandes dents ! — C’est pour te manger ! Et, en disant ces mots, ce méchant Loup se jeta sur le petit Chaperon rouge, et la mangea.`,
    bookmarks: [
      { label: "Début", startsWith: "Il était une fois" },
      { label: "Chez la mère-grand", startsWith: "Le Loup, la voyant entrer" },
    ],
  },
];

export function demoBookmarks(story: DemoStory, now: number): BookmarkItem[] {
  return story.bookmarks
    .map((b, i) => ({ pos: story.content.indexOf(b.startsWith), createdAt: now - (story.bookmarks.length - i) * 1000, label: b.label }))
    .filter((b) => b.pos >= 0);
}
