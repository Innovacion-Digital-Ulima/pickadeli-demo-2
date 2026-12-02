CREATE TABLE `warehouse_state` (
  `id` integer PRIMARY KEY NOT NULL CHECK (`id` = 1),
  `revision` integer NOT NULL,
  `payload` text NOT NULL
);
