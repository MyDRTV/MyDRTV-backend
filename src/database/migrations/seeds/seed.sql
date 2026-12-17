-- PostgreSQL seed: 20 film med 1-3 genrer hver.
-- Hele filen er beregnet til en tom database med denne tabelstruktur.
-- Hele filen køres på tomme tabeller; den opdaterer ikke tidligere seed-data.
-- Genrer og koblinger følger databasen pr. 2026-11-30. Alle genrenavne er på engelsk.
-- Genrerne er manuelt valgte kategorier, ikke et genrefelt fra film-API'et.

SET client_encoding TO 'UTF8';
BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Tabeller oprettes kun, hvis de ikke findes. Eksisterende tabeller ændres ikke.
CREATE TABLE IF NOT EXISTS users (
  user_pk CHAR(32) PRIMARY KEY CHECK (user_pk ~ '^[0-9a-f]{32}$'),
  user_name VARCHAR(50) NOT NULL UNIQUE,
  user_email VARCHAR(255) NOT NULL UNIQUE,
  user_password VARCHAR(255) NOT NULL,
  user_role VARCHAR(10) NOT NULL CHECK (user_role IN ('admin', 'user')),
  user_created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS movies (
  movie_pk CHAR(32) PRIMARY KEY CHECK (movie_pk ~ '^[0-9a-f]{32}$'),
  movie_title VARCHAR(255) NOT NULL,
  movie_release_year BIGINT NOT NULL,
  movie_description TEXT,
  movie_poster_url TEXT
);

CREATE TABLE IF NOT EXISTS genres (
  genre_pk CHAR(32) PRIMARY KEY CHECK (genre_pk ~ '^[0-9a-f]{32}$'),
  genre_name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS junction_movie_genres (
  movie_fk CHAR(32) NOT NULL REFERENCES movies(movie_pk) ON DELETE CASCADE,
  genre_fk CHAR(32) NOT NULL REFERENCES genres(genre_pk) ON DELETE CASCADE,
  PRIMARY KEY (movie_fk, genre_fk)
);

CREATE TABLE IF NOT EXISTS watchlist (
  user_fk CHAR(32) NOT NULL REFERENCES users(user_pk) ON DELETE CASCADE,
  movie_fk CHAR(32) NOT NULL REFERENCES movies(movie_pk) ON DELETE CASCADE,
  watchlist_added_at BIGINT NOT NULL,
  PRIMARY KEY (user_fk, movie_fk)
);

CREATE TABLE IF NOT EXISTS ratings (
  rating_pk CHAR(32) PRIMARY KEY CHECK (rating_pk ~ '^[0-9a-f]{32}$'),
  user_fk CHAR(32) NOT NULL REFERENCES users(user_pk) ON DELETE CASCADE,
  movie_fk CHAR(32) NOT NULL REFERENCES movies(movie_pk) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  UNIQUE (user_fk, movie_fk)
);

-- ============================================================
-- INDEKSSTRATEGI
-- ============================================================
-- PostgreSQL opretter automatisk unikke B-tree-indeks for:
-- users: user_pk, user_name, user_email
-- movies: movie_pk
-- genres: genre_pk, genre_name
-- junction_movie_genres: (movie_fk, genre_fk) via PRIMARY KEY
-- watchlist: (user_fk, movie_fk) via PRIMARY KEY
-- ratings: rating_pk samt (user_fk, movie_fk) via UNIQUE
--
-- De sammensatte indeks understøtter også opslag på første kolonne:
-- filmens genrer, brugerens watchlist og brugerens ratings.
-- Derfor oprettes der ikke ekstra enkeltindeks på disse kolonner.
-- Foreign keys får ikke automatisk indeks på den refererende side.

-- Find film i en genre; understøtter også sletning af en genre.
CREATE INDEX IF NOT EXISTS idx_junction_movie_genres_genre_fk
  ON junction_movie_genres (genre_fk);

-- Find watchlist-poster for en film; understøtter sletning af en film.
CREATE INDEX IF NOT EXISTS idx_watchlist_movie_fk
  ON watchlist (movie_fk);

-- Find ratings for en film, fx til beregning af gennemsnit;
-- understøtter også sletning af en film.
CREATE INDEX IF NOT EXISTS idx_ratings_movie_fk
  ON ratings (movie_fk);

  -- Understøtter titelsøgning med ILIKE og trigramoperatoren %.
CREATE INDEX IF NOT EXISTS idx_movies_movie_title_trgm
  ON movies USING GIN (movie_title gin_trgm_ops);

-- IF NOT EXISTS kontrollerer indeksnavnet, ikke tilsvarende indeks.

-- users: 25 rækker (opdigtede brugere og to demokonti)
INSERT INTO users (user_pk, user_name, user_email, user_password, user_role, user_created_at) VALUES
  ('a9a1269306ff4773a2b49b4f178bb18d', 'admin', 'admin@example.com', '$2b$12$Q3xN6t2EjX/YVuM2s9yqJOuCKlGMqZxFt4CW9vgxrcUHJlQYFVJIG', 'admin', 1790856000000),
  ('341f79d595fa4c79a9408c11833618c5', 'alma', 'alma@example.com', '$2b$12$cJg4LRCcG6FdJ39v/nu2w..AiAo3fCrmjtsd7DZf.JjWggR6e4X.S', 'admin', 1790856000000),
  ('feef3f23f81d43928f39ffc08490b4f2', 'oscar', 'oscar@example.com', '$2b$12$3EWFS/hR0MuVM/0rBwHDLeH.V09df2b2xeDmrrYnBfKJwk5fzbbra', 'user', 1790942400000),
  ('36b05be9efa14f3fa6d1a5f73c9b32e8', 'freja', 'freja@example.com', '$2b$12$0kuTvV920tVyYfcxB3QNN.GqQwFaEHkSS4E4X93XG2w4adz.2oJ8u', 'user', 1790942400000),
  ('9fb72bee83644734a902dfb0b501d613', 'william', 'william@example.com', '$2b$12$C/yzZeWtiUv9x.35xJF8Heq7nzWfkVIEH1e1khI0lIeMTjh0ugmWi', 'user', 1791028800000),
  ('9280e1cce7f54aacaf392a423b224755', 'clara', 'clara@example.com', '$2b$12$y7roXeu/Vx/ya4xnIO1uBO0MahCmhnfszZeQY01iBSA5.2AHWimkW', 'user', 1791028800000),
  ('ea1a9c46a1c64c31a9c298c2a7e2fe8b', 'oliver', 'oliver@example.com', '$2b$12$ZEKIbB2q/0y9HwAvIMgzyuxYM9GYzHQX7X1rgmmDKEg08.wTtehe.', 'user', 1791115200000),
  ('0de171fe1a7c4d13aadbf27bc44e678d', 'ida', 'ida@example.com', '$2b$12$aKRPyF7H.gwscsa8lz18Guf9nhd.jIrlEcvRTBHoGMrDZYG/NTX7a', 'user', 1791115200000),
  ('60d12f44196a4254b39f66bc8500803d', 'noah', 'noah@example.com', '$2b$12$IPkjA9sw0XkZObrYbs5mguhQ3Ss0T/Zu.vAHk9vMibpcxPRBqbSHC', 'user', 1791201600000),
  ('40bf4009b5ac4c1f8861dfeef6985884', 'ella', 'ella@example.com', '$2b$12$Y6JvN8YikmET/fZOHRgGS.On15BV.ezMtZO7jttiPbOnoyc3GtX4G', 'user', 1791201600000),
  ('5c81d9f458b7469f83ab587080bceed5', 'alfred', 'alfred@example.com', '$2b$12$NZCb5BxoRRI0lUImAAs8Se2lRLHKUPpVqPHOMDdxpkrvpsjqOTrVS', 'user', 1791288000000),
  ('5bbb496efb474a4987af628f6d7e0d9e', 'agnes', 'agnes@example.com', '$2b$12$Yj.NnbIcA4ufEuPm/gmZ7OU13PRTXs0BJDT2RnspO13EERP7Uo7LK', 'user', 1791288000000),
  ('fc1cf257b5084313b7f1a8210d5895fa', 'carl', 'carl@example.com', '$2b$12$7MKaloNR0sqCn2eoA3Eh2.OC98W4hjFX9B/Y9o9VkHK/4nIilJyIa', 'user', 1791374400000),
  ('420e72bbf6ae4aba91ea9b560bf3a136', 'sofia', 'sofia@example.com', '$2b$12$YGzuFXmR1I127pytwmK1buJgUEu1b28bkTG5bYQL42hM6qMV7pA3S', 'user', 1791374400000),
  ('5702dcdaf43547679d83b24b744837a8', 'arthur', 'arthur@example.com', '$2b$12$rFU8QNUC.arxg2j121Pd0..aaIs2kf3ljAzGedSjRbqo71tXcGJn2', 'user', 1791460800000),
  ('a6fd6b7dea0c40298fb67808fdac49eb', 'karla', 'karla@example.com', '$2b$12$6fW68h441WiwZKhcTGOid.tWKAphjlPaaMGqHfyuQXifsHKkc5/OC', 'user', 1791460800000),
  ('1f86f0deb5a847fab7d39afdb15cb101', 'malthe', 'malthe@example.com', '$2b$12$L/50vk5e9H1Uxjyd6.Qn1eUf4u7OjwuE744NB/A656z3hFWHPr0TG', 'user', 1791547200000),
  ('898c9caa776849499edb5ff60f80be03', 'laura', 'laura@example.com', '$2b$12$pMtCkRAgTeuym4mU8JVlYeehYGBRCOofhDSHuIiHnkaz.zKPjmWeO', 'user', 1791547200000),
  ('98b5df64b4184cdc9f9bc72eb43bc8e1', 'emil', 'emil@example.com', '$2b$12$niFvPJKFo979Y36SyffQMO6ACSnHiqNbiZ4V4YoM3gbaOLDs8HUau', 'user', 1791633600000),
  ('8a8f9850044f47078e3f678e34b75593', 'maja', 'maja@example.com', '$2b$12$KLjNUpFFODbU7GuvwLSfzOA.pCVLH2sa6v/AtdVzU0I34ius8VKVm', 'user', 1791633600000),
  ('0ccc1930a75067d3076369e5ef41c573', 'sarah', 'sarah@example.com', '$2b$12$Fw3ga3Zg8VLIL1qLko0waOcp1tTU1EccXnWKuxX0KBfQDQiv6XbQa', 'admin', 1791720000000),
  ('01c5f6718325854833386b3e8abfa4d1', 'victor', 'victor@example.com', '$2b$12$BucC95yUB/aFZ8XkiXatBuXJJWP/zbYqs4WfkhLF1aQyWlGfkPooe', 'admin', 1791720000000),
  ('57c37db7fb4501d1e74eaa1b8f6a2d88', 'emma', 'emma@example.com', '$2b$12$UuvEy1NQDGC6edalWK1dheBDp6q3nFSIfGVEy4D7cE6P5GlJW6ugu', 'user', 1791806400000),
  -- Demokonti fra README (adgangskode: password)
  ('611a9cda4ff04fc397b4cffa1974843c', 'Admin', 'admin@mail.com', '$2b$12$vE8X7GU5Ygr2CZA40F60fuTB1FUBAaQSy7ZhWORhGjtbJ/XtFOf0q', 'admin', 1795438399718),
  ('e942a8d86f2e40d9960118f599c8850b', 'User', 'user@mail.com', '$2b$12$vE8X7GU5Ygr2CZA40F60fuTB1FUBAaQSy7ZhWORhGjtbJ/XtFOf0q', 'user', 1797412679746);

-- movies: 20 rækker
INSERT INTO movies (movie_pk, movie_title, movie_release_year, movie_description, movie_poster_url) VALUES
  ('8b9957feb74841d5b70990b9385311dd', 'Castle in the Sky', 1986, 'The orphan Sheeta inherited a mysterious crystal that links her to the mythical sky-kingdom of Laputa. With the help of resourceful Pazu and a rollicking band of sky pirates, she makes her way to the ruins of the once-great civilization. Sheeta and Pazu must outwit the evil Muska, who plans to use Laputa''s science to make himself ruler of the world.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/npOnzAbLh6VOIu3naU5QaEcTepo.jpg'),
  ('6c89a48c91c448869c1cba56f5cac5df', 'Grave of the Fireflies', 1988, 'In the latter part of World War II, a boy and his sister, orphaned when their mother is killed in the firebombing of Tokyo, are left to survive on their own in what remains of civilian life in Japan. The plot follows this boy and his sister as they do their best to survive in the Japanese countryside, battling hunger, prejudice, and pride in their own quiet, personal battle.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/qG3RYlIVpTYclR9TYIsy8p7m7AT.jpg'),
  ('f305683687ea44238d8e03511c4cbb99', 'My Neighbor Totoro', 1988, 'Two sisters move to the country with their father in order to be closer to their hospitalized mother, and discover the surrounding trees are inhabited by Totoros, magical spirits of the forest. When the youngest runs away from home, the older sister seeks help from the spirits to find her.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/rtGDOeG9LzoerkDGZF9dnVeLppL.jpg'),
  ('ce5477a3ee68409b81b3f2a9b23217d2', 'Kiki''s Delivery Service', 1989, 'A young witch, on her mandatory year of independent life, finds fitting into a new community difficult while she supports herself by running an air courier service.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/7nO5DUMnGUuXrA4r2h6ESOKQRrx.jpg'),
  ('4ba7daf266754730ac248366f88b2e3c', 'Only Yesterday', 1991, 'It’s 1982, and Taeko is 27 years old, unmarried, and has lived her whole life in Tokyo. She decides to visit her family in the countryside, and as the train travels through the night, memories flood back of her younger years: the first immature stirrings of romance, the onset of puberty, and the frustrations of math and boys. At the station she is met by young farmer Toshio, and the encounters with him begin to reconnect her to forgotten longings. In lyrical switches between the present and the past, Taeko contemplates the arc of her life, and wonders if she has been true to the dreams of her childhood self.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/xjJU6rwzLX7Jk8HFQfVW6H5guMC.jpg'),
  ('3eb7c92e9fbd48da8f7d3aceb6d36319', 'Porco Rosso', 1992, 'Porco Rosso, known in Japan as Crimson Pig (Kurenai no Buta) is the sixth animated film by Hayao Miyazaki and released in 1992. You''re introduced to an Italian World War I fighter ace, now living as a freelance bounty hunter chasing ''air pirates'' in the Adriatic Sea. He has been given a curse that changed his head to that of a pig. Once called Marco Pagot, he is now known to the world as ''Porco Rosso'', Italian for ''Red Pig.''', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/byKAndF6KQSDpGxp1mTr23jPbYp.jpg'),
  ('f67b6f0e3f894b59ad47aa97966c19e6', 'Pom Poko', 1994, 'As the human city development encroaches on the raccoon population''s forest and meadow habitat, the raccoons find themselves faced with the very real possibility of extinction. In response, the raccoons engage in a desperate struggle to stop the construction and preserve their home.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/kowo9E1e1JcWLXj9cCvAOFZcy5n.jpg'),
  ('9845962fbc90447da75e2c8a10c501c8', 'Whisper of the Heart', 1995, 'Shizuku lives a simple life, dominated by her love for stories and writing. One day she notices that all the library books she has have been previously checked out by the same person: ''Seiji Amasawa''. Curious as to who he is, Shizuku meets a boy her age whom she finds infuriating, but discovers to her shock that he is her ''Prince of Books''. As she grows closer to him, she realises that he merely read all those books to bring himself closer to her. The boy Seiji aspires to be a violin maker in Italy, and it is his dreams that make Shizuku realise that she has no clear path for her life. Knowing that her strength lies in writing, she tests her talents by writing a story about Baron, a cat statuette belonging to Seiji''s grandfather.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/5E3Hvbu0bg38ouYf6chGftVGqZ7.jpg'),
  ('73c1af577ceb4726ae980c92cb731246', 'Princess Mononoke', 1997, 'Ashitaka, a prince of the disappearing Ainu tribe, is cursed by a demonized boar god and must journey to the west to find a cure. Along the way, he encounters San, a young human woman fighting to protect the forest, and Lady Eboshi, who is trying to destroy it. Ashitaka must find a way to bring balance to this conflict.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/jHWmNr7m544fJ8eItsfNk8fs2Ed.jpg'),
  ('0b7351b7a4784f71aa54663083140aa9', 'My Neighbors the Yamadas', 1999, 'The Yamadas are a typical middle class Japanese family in urban Tokyo and this film shows us a variety of episodes of their lives. With tales that range from the humourous to the heartbreaking, we see this family cope with life''s little conflicts, problems and joys in their own way.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/wTGuHmMIBBgKakY80J1D52VvQKI.jpg'),
  ('d3c61d4826be442faf2a597924904933', 'Spirited Away', 2001, 'Spirited Away is an Oscar winning Japanese animated film about a ten year old girl who wanders away from her parents along a path that leads to a world ruled by strange and unusual monster-like animals. Her parents have been changed into pigs along with others inside a bathhouse full of these creatures. Will she ever see the world how it once was?', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg'),
  ('88cc5ccd299f4d18bfc8454ab4d99da5', 'The Cat Returns', 2002, 'Haru, a schoolgirl bored by her ordinary routine, saves the life of an unusual cat and suddenly her world is transformed beyond anything she ever imagined. The Cat King rewards her good deed with a flurry of presents, including a very shocking proposal of marriage to his son! Haru embarks on an unexpected journey to the Kingdom of Cats where her eyes are opened to a whole other world.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/avPMO5cnaGHgLaNiAIhy33WoQLm.jpg'),
  ('cde595f4741d48f5bd2c0c034c5e6690', 'Howl''s Moving Castle', 2004, 'When Sophie, a shy young woman, is cursed with an old body by a spiteful witch, her only chance of breaking the spell lies with a self-indulgent yet insecure young wizard and his companions in his legged, walking home.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/TkTPELv4kC3u1lkloush8skOjE.jpg'),
  ('257e5392f19c426c8966863ecb72ee8b', 'Tales from Earthsea', 2006, 'Something bizarre has come over the land. The kingdom is deteriorating. People are beginning to act strange... What''s even more strange is that people are beginning to see dragons, which shouldn''t enter the world of humans. Due to all these bizarre events, Ged, a wandering wizard, is investigating the cause. During his journey, he meets Prince Arren, a young distraught teenage boy. While Arren may look like a shy young teen, he has a severe dark side, which grants him strength, hatred, ruthlessness and has no mercy, especially when it comes to protecting Teru. For the witch Kumo this is a perfect opportunity. She can use the boy''s ''fears'' against the very one who would help him, Ged.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/67yYwCPq7NbxSF6BIIXCMD34sY0.jpg'),
  ('1ee748c3c41748aa9a51a3b3c8fd63ca', 'Ponyo', 2008, 'The son of a sailor, 5-year old Sosuke lives a quiet life on an oceanside cliff with his mother Lisa. One fateful day, he finds a beautiful goldfish trapped in a bottle on the beach and upon rescuing her, names her Ponyo. But she is no ordinary goldfish. The daughter of a masterful wizard and a sea goddess, Ponyo uses her father''s magic to transform herself into a young girl and quickly falls in love with Sosuke, but the use of such powerful sorcery causes a dangerous imbalance in the world. As the moon steadily draws nearer to the earth and Ponyo''s father sends the ocean''s mighty waves to find his daughter, the two children embark on an adventure of a lifetime to save the world and fulfill Ponyo''s dreams of becoming human.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/mikKSEdk5kLhflWXbp4S5mmHsDo.jpg'),
  ('96ed8c597bd54e15a628729f36fe0145', 'Arrietty', 2010, '14-year-old Arrietty and the rest of the Clock family live in peaceful anonymity as they make their own home from items ''borrowed'' from the house''s human inhabitants. However, life changes for the Clocks when a human boy discovers Arrietty.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/oc2OB2KDmSRDMelKEAA1n4YRQL0.jpg'),
  ('be02b9e494fb43939b8d24178ea129b2', 'From Up on Poppy Hill', 2011, 'The story is set in 1963 in Yokohama. Kokuriko Manor sits on a hill overlooking the harbour. A 16 year-old girl, Umi, lives in that house. Every morning she raises a signal flag facing the sea. The flag means “I pray for safe voyages”. A 17 year-old boy, Shun, always sees this flag from the sea as he rides a tugboat to school. Gradually the pair are drawn to each other but they are faced with a sudden trial. Even so, they keep going without running from facing the hardships of reality.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/rRLYX4RZIyloHSJwvZKAhphAjiB.jpg'),
  ('fdca51410dac42d288f86215165aa10f', 'The Wind Rises', 2013, 'A lifelong love of flight inspires Japanese aviation engineer Jiro Horikoshi, whose storied career includes the creation of the A-6M World War II fighter plane.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/jfwSexzlIzaOgxP9A8bTA6t8YYb.jpg'),
  ('915e68ef8c394f498be3b26308d4e808', 'The Tale of the Princess Kaguya', 2013, 'A bamboo cutter named Sanuki no Miyatsuko discovers a miniature girl inside a glowing bamboo shoot. Believing her to be a divine presence, he and his wife decide to raise her as their own, calling her ''Princess''.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/mWRQNlWXYYfd2z4FRm99MsgHgiA.jpg'),
  ('d21ba516060648c29f36c9bbe0b1d163', 'When Marnie Was There', 2014, 'The film follows Anna Sasaki living with her relatives in the seaside town. Anna comes across a nearby abandoned mansion, where she meets Marnie, a mysterious girl who asks her to promise to keep their secrets from everyone. As the summer progresses, Anna spends more time with Marnie, and eventually Anna learns the truth about her family and foster care.', 'https://image.tmdb.org/t/p/w600_and_h900_bestv2/vug1dvDI1tSa60Z8qjCuUE7ntkO.jpg');

-- genres: 20 rækker
INSERT INTO genres (genre_pk, genre_name) VALUES
  ('476c4175849b49a28c904a0090c1f33e', 'Drama'),
  ('a36b40978d934653af64b179af86fb7e', 'Thriller'),
  ('ff119c6148d24c1d8dc1423a85f0fb55', 'Action'),
  ('f60a73a8ad144320b8687a99ed9e25b1', 'Fantasy'),
  ('5ab23748af5345f5b11a3f282ebf8814', 'Animation'),
  ('4ffe69a4e7f948c6b9a96190a6b74cfb', 'Sport'),
  ('d482ea83465f49af836d09f98ca02d28', 'Crime'),
  ('c2a41683b6c8434fa6555b9a4f9ba738', 'Romance'),
  ('52b879dcc5a24473a9a446d898a3bb6a', 'Adventure'),
  ('7d972c4179e94fcdbe4351c429b514c9', 'Science Fiction'),
  ('a77cce6d7cca400d8281d42beb44ac9f', 'Horror'),
  ('faa0fb3ab9ec4b56832753b6b5f0f3b8', 'Documentary'),
  ('e8b7281dc4684c26a6067483304bf010', 'History'),
  ('2b17c625f57f4b2aacbb2c5f1e981192', 'War'),
  ('23db1abc35af40b7bcfccaf855bc67ba', 'Mystery'),
  ('49db0858b42e40c5979a6ce5642e6b86', 'Biography'),
  ('4ecf23a1b5954278a79732fc67ca0dc8', 'Comedy'),
  ('ce39d01e73a64f31b2a48d53813ca3ed', 'Family'),
  ('7a5f16b0c24e4d57b813e0f967a4cb32', 'Musical'),
  ('d99a12f54bc74fdb9e4216ad0758b3c6', 'Western');

-- junction_movie_genres: 26 rækker; hver film har 1-3 genrer
INSERT INTO junction_movie_genres (movie_fk, genre_fk) VALUES
  ('8b9957feb74841d5b70990b9385311dd', '2b17c625f57f4b2aacbb2c5f1e981192'),
  ('6c89a48c91c448869c1cba56f5cac5df', 'd482ea83465f49af836d09f98ca02d28'),
  ('f305683687ea44238d8e03511c4cbb99', 'faa0fb3ab9ec4b56832753b6b5f0f3b8'),
  ('ce5477a3ee68409b81b3f2a9b23217d2', 'a36b40978d934653af64b179af86fb7e'),
  ('4ba7daf266754730ac248366f88b2e3c', 'f60a73a8ad144320b8687a99ed9e25b1'),
  ('3eb7c92e9fbd48da8f7d3aceb6d36319', '52b879dcc5a24473a9a446d898a3bb6a'),
  ('f67b6f0e3f894b59ad47aa97966c19e6', '7d972c4179e94fcdbe4351c429b514c9'),
  ('9845962fbc90447da75e2c8a10c501c8', 'e8b7281dc4684c26a6067483304bf010'),
  ('73c1af577ceb4726ae980c92cb731246', 'c2a41683b6c8434fa6555b9a4f9ba738'),
  ('0b7351b7a4784f71aa54663083140aa9', 'a36b40978d934653af64b179af86fb7e'),
  ('d3c61d4826be442faf2a597924904933', '49db0858b42e40c5979a6ce5642e6b86'),
  ('88cc5ccd299f4d18bfc8454ab4d99da5', '4ffe69a4e7f948c6b9a96190a6b74cfb'),
  ('cde595f4741d48f5bd2c0c034c5e6690', 'e8b7281dc4684c26a6067483304bf010'),
  ('257e5392f19c426c8966863ecb72ee8b', 'e8b7281dc4684c26a6067483304bf010'),
  ('1ee748c3c41748aa9a51a3b3c8fd63ca', '7d972c4179e94fcdbe4351c429b514c9'),
  ('96ed8c597bd54e15a628729f36fe0145', 'a36b40978d934653af64b179af86fb7e'),
  ('be02b9e494fb43939b8d24178ea129b2', '5ab23748af5345f5b11a3f282ebf8814'),
  ('fdca51410dac42d288f86215165aa10f', 'ff119c6148d24c1d8dc1423a85f0fb55'),
  ('915e68ef8c394f498be3b26308d4e808', '7d972c4179e94fcdbe4351c429b514c9'),
  ('d21ba516060648c29f36c9bbe0b1d163', '4ffe69a4e7f948c6b9a96190a6b74cfb'),
  ('f305683687ea44238d8e03511c4cbb99', 'ce39d01e73a64f31b2a48d53813ca3ed'),
  ('0b7351b7a4784f71aa54663083140aa9', '4ecf23a1b5954278a79732fc67ca0dc8'),
  ('d3c61d4826be442faf2a597924904933', '5ab23748af5345f5b11a3f282ebf8814'),
  ('d3c61d4826be442faf2a597924904933', 'f60a73a8ad144320b8687a99ed9e25b1'),
  ('1ee748c3c41748aa9a51a3b3c8fd63ca', 'ce39d01e73a64f31b2a48d53813ca3ed'),
  ('1ee748c3c41748aa9a51a3b3c8fd63ca', '5ab23748af5345f5b11a3f282ebf8814')
ON CONFLICT (movie_fk, genre_fk) DO NOTHING;

-- watchlist: 20 rækker
INSERT INTO watchlist (user_fk, movie_fk, watchlist_added_at) VALUES
  ('341f79d595fa4c79a9408c11833618c5', '8b9957feb74841d5b70990b9385311dd', 1791806400000),
  ('341f79d595fa4c79a9408c11833618c5', 'f305683687ea44238d8e03511c4cbb99', 1791806400000),
  ('341f79d595fa4c79a9408c11833618c5', '4ba7daf266754730ac248366f88b2e3c', 1791892800000),
  ('feef3f23f81d43928f39ffc08490b4f2', '8b9957feb74841d5b70990b9385311dd', 1791892800000),
  ('feef3f23f81d43928f39ffc08490b4f2', '6c89a48c91c448869c1cba56f5cac5df', 1791979200000),
  ('36b05be9efa14f3fa6d1a5f73c9b32e8', 'ce5477a3ee68409b81b3f2a9b23217d2', 1791979200000),
  ('36b05be9efa14f3fa6d1a5f73c9b32e8', '9845962fbc90447da75e2c8a10c501c8', 1792065600000),
  ('9fb72bee83644734a902dfb0b501d613', '3eb7c92e9fbd48da8f7d3aceb6d36319', 1792065600000),
  ('9280e1cce7f54aacaf392a423b224755', 'f67b6f0e3f894b59ad47aa97966c19e6', 1792152000000),
  ('ea1a9c46a1c64c31a9c298c2a7e2fe8b', '73c1af577ceb4726ae980c92cb731246', 1792152000000),
  ('0de171fe1a7c4d13aadbf27bc44e678d', '0b7351b7a4784f71aa54663083140aa9', 1792238400000),
  ('60d12f44196a4254b39f66bc8500803d', 'd3c61d4826be442faf2a597924904933', 1792238400000),
  ('40bf4009b5ac4c1f8861dfeef6985884', '88cc5ccd299f4d18bfc8454ab4d99da5', 1792324800000),
  ('5c81d9f458b7469f83ab587080bceed5', 'cde595f4741d48f5bd2c0c034c5e6690', 1792324800000),
  ('5bbb496efb474a4987af628f6d7e0d9e', '257e5392f19c426c8966863ecb72ee8b', 1792411200000),
  ('fc1cf257b5084313b7f1a8210d5895fa', '1ee748c3c41748aa9a51a3b3c8fd63ca', 1792411200000),
  ('420e72bbf6ae4aba91ea9b560bf3a136', '96ed8c597bd54e15a628729f36fe0145', 1792497600000),
  ('5702dcdaf43547679d83b24b744837a8', 'be02b9e494fb43939b8d24178ea129b2', 1792497600000),
  ('a6fd6b7dea0c40298fb67808fdac49eb', 'fdca51410dac42d288f86215165aa10f', 1792584000000),
  ('1f86f0deb5a847fab7d39afdb15cb101', '915e68ef8c394f498be3b26308d4e808', 1792584000000);

-- ratings: 20 rækker
INSERT INTO ratings (rating_pk, user_fk, movie_fk, rating) VALUES
  ('13a5aeeb01b442f69899d0d95cbd5cbb', '341f79d595fa4c79a9408c11833618c5', '6c89a48c91c448869c1cba56f5cac5df', 5),
  ('e993989fcb444af2901448a6d1ca1561', '341f79d595fa4c79a9408c11833618c5', 'ce5477a3ee68409b81b3f2a9b23217d2', 3),
  ('66e9b90bc8cc4078909b11392ceda08a', 'feef3f23f81d43928f39ffc08490b4f2', 'f305683687ea44238d8e03511c4cbb99', 4),
  ('c3dd79a5320348898d31be47c1602880', 'feef3f23f81d43928f39ffc08490b4f2', '4ba7daf266754730ac248366f88b2e3c', 2),
  ('7d1e1a9df89e482591134a97904da0c6', '36b05be9efa14f3fa6d1a5f73c9b32e8', '8b9957feb74841d5b70990b9385311dd', 5),
  ('c42eba411992490084a945f11af7a998', '36b05be9efa14f3fa6d1a5f73c9b32e8', '3eb7c92e9fbd48da8f7d3aceb6d36319', 4),
  ('55fd63904d504fd4963edc7879d5bb63', '9fb72bee83644734a902dfb0b501d613', '8b9957feb74841d5b70990b9385311dd', 3),
  ('a0e1451cd3984fc1be66d71923bf310d', '9fb72bee83644734a902dfb0b501d613', 'f67b6f0e3f894b59ad47aa97966c19e6', 1),
  ('c1b254fba1414fa4a1c6843c1d6e68b9', '9280e1cce7f54aacaf392a423b224755', '6c89a48c91c448869c1cba56f5cac5df', 4),
  ('8fa328759c0941709860290c41a58022', '9280e1cce7f54aacaf392a423b224755', '9845962fbc90447da75e2c8a10c501c8', 5),
  ('5ab29311a9454e159a20c75637eaffbb', 'ea1a9c46a1c64c31a9c298c2a7e2fe8b', 'f305683687ea44238d8e03511c4cbb99', 2),
  ('850fc30d6a304b06a0374e2f3ba195da', 'ea1a9c46a1c64c31a9c298c2a7e2fe8b', '0b7351b7a4784f71aa54663083140aa9', 3),
  ('73d2e7fd5b664207ab0489f6a6bc75d6', '0de171fe1a7c4d13aadbf27bc44e678d', 'ce5477a3ee68409b81b3f2a9b23217d2', 4),
  ('451a3e0f76524095a535c2210906cbb6', '60d12f44196a4254b39f66bc8500803d', '4ba7daf266754730ac248366f88b2e3c', 5),
  ('06a052aa126a421b9e8daf1225d02fb1', '40bf4009b5ac4c1f8861dfeef6985884', '3eb7c92e9fbd48da8f7d3aceb6d36319', 1),
  ('6a6ffec577474887ad9d169db788f969', '5c81d9f458b7469f83ab587080bceed5', 'f67b6f0e3f894b59ad47aa97966c19e6', 3),
  ('c96ea84712714cfcb23400e8cb2844bf', '5bbb496efb474a4987af628f6d7e0d9e', '9845962fbc90447da75e2c8a10c501c8', 4),
  ('4a23fefb71724f93b383c3654daced1d', 'fc1cf257b5084313b7f1a8210d5895fa', '73c1af577ceb4726ae980c92cb731246', 5),
  ('dcbfeb8b326346da8120eac598e9bea3', '420e72bbf6ae4aba91ea9b560bf3a136', 'd3c61d4826be442faf2a597924904933', 2),
  ('feaf46e8181c48debc7d3149addf076a', '5702dcdaf43547679d83b24b744837a8', '88cc5ccd299f4d18bfc8454ab4d99da5', 4);

COMMIT;

-- Kontrol: 20 rækker pr. tabel, undtagen users med 23 og junction_movie_genres med 26.
SELECT 'users' AS tabel, COUNT(*) AS antal FROM users
UNION ALL
SELECT 'movies' AS tabel, COUNT(*) AS antal FROM movies
UNION ALL
SELECT 'genres' AS tabel, COUNT(*) AS antal FROM genres
UNION ALL
SELECT 'junction_movie_genres' AS tabel, COUNT(*) AS antal FROM junction_movie_genres
UNION ALL
SELECT 'watchlist' AS tabel, COUNT(*) AS antal FROM watchlist
UNION ALL
SELECT 'ratings' AS tabel, COUNT(*) AS antal FROM ratings;

-- Kildemapping (lokal movie_pk -> Studio Ghibli API film-ID):
-- 8b9957feb74841d5b70990b9385311dd -> 2baf70d1-42bb-4437-b551-e5fed5a87abe | Castle in the Sky
-- 6c89a48c91c448869c1cba56f5cac5df -> 12cfb892-aac0-4c5b-94af-521852e46d6a | Grave of the Fireflies
-- f305683687ea44238d8e03511c4cbb99 -> 58611129-2dbc-4a81-a72f-77ddfc1b1b49 | My Neighbor Totoro
-- ce5477a3ee68409b81b3f2a9b23217d2 -> ea660b10-85c4-4ae3-8a5f-41cea3648e3e | Kiki's Delivery Service
-- 4ba7daf266754730ac248366f88b2e3c -> 4e236f34-b981-41c3-8c65-f8c9000b94e7 | Only Yesterday
-- 3eb7c92e9fbd48da8f7d3aceb6d36319 -> ebbb6b7c-945c-41ee-a792-de0e43191bd8 | Porco Rosso
-- f67b6f0e3f894b59ad47aa97966c19e6 -> 1b67aa9a-2e4a-45af-ac98-64d6ad15b16c | Pom Poko
-- 9845962fbc90447da75e2c8a10c501c8 -> ff24da26-a969-4f0e-ba1e-a122ead6c6e3 | Whisper of the Heart
-- 73c1af577ceb4726ae980c92cb731246 -> 0440483e-ca0e-4120-8c50-4c8cd9b965d6 | Princess Mononoke
-- 0b7351b7a4784f71aa54663083140aa9 -> 45204234-adfd-45cb-a505-a8e7a676b114 | My Neighbors the Yamadas
-- d3c61d4826be442faf2a597924904933 -> dc2e6bd1-8156-4886-adff-b39e6043af0c | Spirited Away
-- 88cc5ccd299f4d18bfc8454ab4d99da5 -> 90b72513-afd4-4570-84de-a56c312fdf81 | The Cat Returns
-- cde595f4741d48f5bd2c0c034c5e6690 -> cd3d059c-09f4-4ff3-8d63-bc765a5184fa | Howl's Moving Castle
-- 257e5392f19c426c8966863ecb72ee8b -> 112c1e67-726f-40b1-ac17-6974127bb9b9 | Tales from Earthsea
-- 1ee748c3c41748aa9a51a3b3c8fd63ca -> 758bf02e-3122-46e0-884e-67cf83df1786 | Ponyo
-- 96ed8c597bd54e15a628729f36fe0145 -> 2de9426b-914a-4a06-a3a0-5e6d9d3886f6 | Arrietty
-- be02b9e494fb43939b8d24178ea129b2 -> 45db04e4-304a-4933-9823-33f389e8d74d | From Up on Poppy Hill
-- fdca51410dac42d288f86215165aa10f -> 67405111-37a5-438f-81cc-4666af60c800 | The Wind Rises
-- 915e68ef8c394f498be3b26308d4e808 -> 578ae244-7750-4d9f-867b-f3cd3d6fecf4 | The Tale of the Princess Kaguya
-- d21ba516060648c29f36c9bbe0b1d163 -> 5fdfb320-2a02-49a7-94ff-5ca418cae602 | When Marnie Was There

-- API-projektets licens: https://github.com/janaipakos/ghibliapi/blob/master/LICENSE
-- The MIT License (MIT)
-- 
-- Copyright (c) 2013 typicode
-- Vis film og genrer uden en kolonne med antal.
SELECT m.movie_pk, m.movie_title,
       STRING_AGG(g.genre_name, ', ' ORDER BY g.genre_name) AS genrer
FROM movies AS m
LEFT JOIN junction_movie_genres AS j ON j.movie_fk = m.movie_pk
LEFT JOIN genres AS g ON g.genre_pk = j.genre_fk
GROUP BY m.movie_pk, m.movie_title
ORDER BY m.movie_title;
