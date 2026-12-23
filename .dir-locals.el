;;; Directory Local Variables
;;; For more information see (info "(Emacs) Directory Variables")
;;;
;;; Format JSON files in this project with Biome, preferring the
;;; project-local node_modules/.bin/biome.

((json-ts-mode . ((apheleia-formatter . biome)))
 (typescript-ts-mode . ((apheleia-formatter . biome)))
 (tsx-ts-mode . ((apheleia-formatter . biome))))
