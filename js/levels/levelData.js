/**
 * Level collection in standard XSB notation:
 *
 *   #  wall     @  player          $  box
 *   .  goal     +  player on goal  *  box on goal     (space) floor
 *
 * Every level has a stable `id` - progress is stored by id, so levels can be
 * re-ordered or inserted without corrupting saved games.
 *
 * All levels are original designs. Their solvability and optimal push count
 * are verified by `node tools/verify-levels.js` (see README). Levels 5-25
 * were built with the level forge (tools/forge.js): a room is designed by
 * hand, then a backwards search from the solved position selects the start
 * position that needs the most pushes. The `concept` field documents the
 * idea each level teaches; it is shown in the level selection.
 */
(function (S) {
  'use strict';

  S.LEVELS = [
    {
      id: 'k01', name: 'Erster Schub', concept: 'Schiebe die Kiste auf die Rune.',
      map: [
        ' ######',
        '##    #',
        '#@ $ .#',
        '##    #',
        ' ######',
      ],
    },
    {
      id: 'k02', name: 'Um die Ecke', concept: 'Stell dich hinter die Kiste, um die Richtung zu wechseln.',
      map: [
        '#####',
        '#@  #',
        '# $ ###',
        '#   . #',
        '#######',
      ],
    },
    {
      id: 'k03', name: 'Zwei Kisten', concept: 'Kisten lassen sich nur schieben, nie ziehen.',
      map: [
        '#######',
        '#  .  #',
        '# $#$ #',
        '#  @  #',
        '#. #  #',
        '#######',
      ],
    },
    {
      id: 'k04', name: 'Vorsicht, Ecken!', concept: 'Eine Kiste in einer Ecke ist verloren.',
      map: [
        '########',
        '#   #  #',
        '# $   .#',
        '#  #$  #',
        '#.   @ #',
        '########',
      ],
    },
    {
      id: 'k05', name: 'Die Treppe', concept: 'Plane die Reihenfolge der Kisten.',
      map: [
        '  ####',
        '  #@ ###',
        '  #    #',
        '### #. #',
        '# $.#. #',
        '# #  $ #',
        '#   #$ #',
        '#####  #',
        '    ####',
      ],
    },
    {
      id: 'k06', name: 'Zwillingskammern', concept: 'Zwei Kammern, ein Durchgang.',
      map: [
        ' #######',
        '##  #@ ##',
        '#  .#.$ #',
        '#    $  #',
        '# $.#.$ #',
        '##  #  ##',
        ' #######',
      ],
    },
    {
      id: 'k07', name: 'Kellerloch', concept: 'Kisten an der Wand kommen nur entlang der Wand weiter.',
      map: [
        '   #####',
        '####   #',
        '#@$. # #',
        '# #..  #',
        '#  #.$##',
        '## $$ #',
        ' #   ##',
        ' #####',
      ],
    },
    {
      id: 'k08', name: 'Verwinkelt', concept: 'Wege freihalten.',
      map: [
        '##########',
        '#    #@  #',
        '# ## .$# #',
        '#  .#. $ #',
        '##$#  ## #',
        '#   .#   #',
        '# #   $ ##',
        '#   #####',
        '#####',
      ],
    },
    {
      id: 'k09', name: 'Der Engpass', concept: 'Durch den Engpass passt immer nur eine Kiste.',
      map: [
        '#####',
        '#@  ####',
        '# #$$  #',
        '# ...# #',
        '#  #.  #',
        '##$$ ###',
        ' #   #',
        ' #####',
      ],
    },
    {
      id: 'k10', name: 'Der lange Gang', concept: 'Fülle einen Gang von hinten nach vorne.',
      map: [
        '########',
        '#+.. $ #',
        '###$#  #',
        '  #    #',
        '  # #$ #',
        '  #    #',
        '  ######',
      ],
    },
    {
      id: 'k11', name: 'Durch den Tunnel', concept: 'Im Tunnel gibt es kein Umkehren.',
      map: [
        '#########',
        '#   #   #',
        '#  $@$. #',
        '#   #.. #',
        '### #####',
        '  # $ #',
        '  #   #',
        '  #####',
      ],
    },
    {
      id: 'k12', name: 'Die Reihe', concept: 'Die Zielreihe muss in der richtigen Reihenfolge gefüllt werden.',
      map: [
        '##########',
        '#   ##   #',
        '# #    # #',
        '#  ....  #',
        '##$#$$#$##',
        ' #   @  #',
        ' ########',
      ],
    },
    {
      id: 'k13', name: 'Enge Nische', concept: 'Erst Platz schaffen, dann einsortieren.',
      map: [
        '  ######',
        '###    #',
        '#@$$## #',
        '# # .. #',
        '# $ ..##',
        '### $ #',
        '  #   #',
        '  #####',
      ],
    },
    {
      id: 'k14', name: 'Das Quartett', concept: 'Ein Viererblock verlangt eine feste Reihenfolge.',
      map: [
        '  ##########',
        '  #    #   #',
        '  # ##   # #',
        '### #  ### #',
        '#@$ ..#    #',
        '# # .. $ # #',
        '# $$## #   #',
        '###    #####',
        '  ######',
      ],
    },
    {
      id: 'k15', name: 'Labyrinth', concept: 'Zwischenlager nutzen.',
      map: [
        '  ######',
        '  #    ###',
        '###$#.  #',
        '# $+$ # #',
        '# #$#.  #',
        '#  .$ ###',
        '###.  #',
        '  #   #',
        '  #####',
      ],
    },
    {
      id: 'k16', name: 'Das Kreuz', concept: 'Sechs Kisten, viele Wege - aber nur wenige führen zum Ziel.',
      map: [
        '###########',
        '#    #@   #',
        '# ##$$$## #',
        '#  #.#.#  #',
        '# $ . . $ #',
        '#  #.#.#  #',
        '# ##  $## #',
        '#    #    #',
        '###########',
      ],
    },
    {
      id: 'k17', name: 'Umwege', concept: 'Der kürzeste Weg ist selten der richtige.',
      map: [
        '  ######',
        '  #    #',
        '###$## #',
        '# $.   ##',
        '# #.#.$ #',
        '#  . $# #',
        '### @   #',
        '  #######',
      ],
    },
    {
      id: 'k18', name: 'Die Ausnahme', concept: 'Manchmal muss eine Kiste ihr Ziel wieder verlassen.',
      map: [
        '#######',
        '#     ###',
        '# #*#$$ #',
        '# . . # #',
        '##.#. $ #',
        ' # $ ## #',
        ' # @    #',
        ' ########',
      ],
    },
    {
      id: 'k19', name: 'Weinkeller', concept: 'Blockaden durch zwei Kisten an einer Wand vermeiden.',
      map: [
        '   #######',
        '   #@ #  #',
        '####$.$  #',
        '#  . ## ##',
        '# # .    #',
        '# $ #.$# #',
        '###      #',
        '  #   ####',
        '  #####',
      ],
    },
    {
      id: 'k20', name: 'Sechs Kisten', concept: 'Viele Kisten auf engem Raum.',
      map: [
        '   ########',
        '   #  #   #',
        '#### $    #',
        '#   .#.## #',
        '# #. $$.$ #',
        '#   ##+#  #',
        '### $.$ ###',
        '  #     #',
        '  #######',
      ],
    },
    {
      id: 'k21', name: 'Gewölbe', concept: 'Mehrschrittplanung: Jede Kiste hat ihren Moment.',
      map: [
        '  ########',
        '  #   #  #',
        '###$#    #',
        '#@$ ## # #',
        '# # $.$  #',
        '# $ ...###',
        '### #.  #',
        '  #     #',
        '  #######',
      ],
    },
    {
      id: 'k22', name: 'Katakomben', concept: 'Lange Wege, kurze Geduld.',
      map: [
        '  ########',
        '  #   #  #',
        '  #$.    #',
        '### #.## #',
        '#  $. #  #',
        '# # $.$  #',
        '#   ## @##',
        '######  #',
        '     ####',
      ],
    },
    {
      id: 'k23', name: 'Der Hüter', concept: 'Die Kiste auf dem Ziel steht im Weg.',
      map: [
        ' ##########',
        ' #@   #   #',
        '##$##$# # #',
        '# $ . $   #',
        '# #*#.### #',
        '#   . .   #',
        '#####  ## #',
        '    #     #',
        '    #######',
      ],
    },
    {
      id: 'k24', name: 'Schatzkammer', concept: 'Die Schatzkammer hat nur einen Eingang.',
      map: [
        '##########',
        '#...#    #',
        '#..$#$## #',
        '#      $@#',
        '#  ##$#$ #',
        '#     #  #',
        '##########',
      ],
    },
    {
      id: 'k25', name: 'Das Meisterstück', concept: 'Alles, was du gelernt hast.',
      map: [
        '###########',
        '#   #     #',
        '# #   # # #',
        '#   ##.   #',
        '##$#.  .# #',
        '#@$. ##$. #',
        '# #$$.  $##',
        '#   ##   #',
        '##########',
      ],
    },
  ];
})(window.Sokoban);
