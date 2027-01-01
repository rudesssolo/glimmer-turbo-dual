// Sample texts for the race, written for this page. About 500 tokens each.
GTD.samples = {
  code: `LAYERS = 52
WHOLE_WINDOW = set(range(3, LAYERS, 4))
CARDS = {"first": 16384, "main": 11300}


def whole(layers):
    """How many of these layers keep the whole window."""
    return sum(1 for layer in layers if layer in WHOLE_WINDOW)


def free_memory(on_main, window=1, pictures=False):
    """Estimated free memory in MiB on both cards."""
    cut = LAYERS - on_main
    first, main = range(cut), range(cut, LAYERS)
    free_first = CARDS["first"] - 280 - 240 * len(first)
    free_first -= 136 * window * whole(first)
    if pictures:
        free_first -= 2300
    free_main = CARDS["main"] - 3250 - 240 * len(main)
    free_main -= 136 * window * whole(main)
    return free_first, free_main


def best_cut(window=1, pictures=False, reserve=2048):
    """The most layers the main card can take, with room to spare."""
    for on_main in range(22, 15, -1):
        first, main = free_memory(on_main, window, pictures)
        if main >= reserve and first > 0:
            return on_main
    return None


def report():
    for window, name in ((1, "256K"), (2, "512K")):
        for pictures in (False, True):
            cut = best_cut(window, pictures)
            first, main = free_memory(cut, window, pictures)
            label = "with pictures" if pictures else "text only"
            print(f"{name}, {label}: {cut} layers on the main card")
            print(f"  first card: {first:,} MiB free")
            print(f"  main card:  {main:,} MiB free")


if __name__ == "__main__":
    report()
`,
  prose: `Il vecchio tipografo aveva solo due inchiostri, un blu e un rosso, e con quelli stampava tutto. I clienti nuovi gli chiedevano dove tenesse il nero. Lui sorrideva, prendeva un foglio e lo faceva passare due volte sotto il torchio: prima il blu, poi il rosso. Dove i colori si incontravano, la parola diventava nera.

Il segreto, diceva, non stava negli inchiostri ma nel registro. Se il secondo passaggio cadeva un capello più in là, la parola si sdoppiava e sembrava tremare. Allora fermava la macchina, spostava il foglio con due dita e ricominciava, senza fretta e senza una parola di troppo.

Un inverno il torchio grande si ruppe. Gliene restarono due piccoli, comprati in anni diversi, che non si somigliavano per niente: uno largo e paziente, l'altro stretto e nervoso. Nessuno dei due reggeva da solo un manifesto intero. Il tipografo ci pensò una notte, poi tagliò il lavoro in due parti disuguali, diede la più lunga al torchio largo e la più corta a quello veloce, e tese fra i due una cordicella per far scorrere i fogli.

La prima mattina il foglio arrivò storto. La seconda arrivò dritto ma in ritardo. Alla terza, i due torchi trovarono lo stesso passo, e il vicolo si riempì di un rumore doppio e regolare, come di un cavallo al trotto.

A mezzogiorno i manifesti erano già appesi ad asciugare, il doppio del solito. L'apprendista li contò due volte, perché non ci credeva. Poi chiese quale dei due torchi avesse fatto il lavoro migliore. Il vecchio staccò un foglio, lo alzò contro la finestra e gli mostrò una parola nera, nitida, senza un'ombra di colore ai bordi. «Dimmelo tu», rispose, e tornò a pulire i rulli.`,
  reason: `The question: with a 512K window, how many layers can the main card take and still keep 2,048 MiB free?

Start from what the main card has. 11,300 MiB are usable, and 3,250 go to the output, the drafter and the work space. That leaves 8,050 for layers.

Every layer costs 240. Some cost more: layers 3, 7, 11 and so on keep the whole window, and with 512K each of them needs another 272. So I have to count how many of those land on the main card, which takes the highest numbers.

Try 16 layers. They are 36 to 51. The ones that keep the window are 39, 43, 47 and 51, so four. 16 times 240 is 3,840, and 4 times 272 is 1,088. 8,050 minus 4,928 leaves 3,122. Plenty.

Try 17. Now layer 35 comes along, and it keeps the window too. 4,080 plus 1,360 is 5,440, which leaves 2,610. That single layer cost 512.

Try 18. Layer 34 is an ordinary one. The sum is 5,680, and 2,370 stay free.

Try 19. Layer 33, ordinary again. 5,920 in total, 2,130 free. Still above the line, by 82.

Try 20. Layer 32. 6,160 in total, 1,890 free. Below the line, so this one is out.

Wait, did I forget the pictures? The picture reader sits on the first card, so it changes nothing here. It matters for the other side: with 19 layers on the main card the first one holds 33. That is 7,920 for the layers and 2,176 for the eight that keep the window. Add 280, and 2,300 if pictures are on. 16,384 minus 12,676 leaves 3,708, which is fine.

So the answer is 19 layers. It is also the most the memory allows, not the most comfortable choice: a margin of 82 is thin, and with the window full the real figure can be lower. With 16 layers the card keeps about a thousand more, and each step takes only 1.8 milliseconds longer.`
};
