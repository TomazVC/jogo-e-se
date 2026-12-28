export const CATEGORIES = [
  { id: 1, name: "Imaginação", color: "#ffdc68" },
  { id: 2, name: "Dilemas", color: "#ffa7bf" },
  { id: 3, name: "Absurdos", color: "#91dfca" },
  { id: 4, name: "Sobrevivência", color: "#ffb47c" },
  { id: 5, name: "Pessoal", color: "#c6b3ff" },
  { id: 6, name: "Superpoderes", color: "#98d9fa" },
];

// Um grupo por categoria, na mesma ordem. Cada item: [pergunta, reviravolta].
// Para acrescentar perguntas, ponha no FIM do grupo: o id é categoria * 1000 + posição.
const DATA = [
  [
    ["Se você tivesse que vender uma única coisa pelo resto da vida para sobreviver, o que venderia?","Você precisa fabricar tudo sozinho, sem funcionários. Ainda escolheria a mesma coisa?"],
    ["Se você fosse um deus da mitologia, seria o deus de quê?","Invente uma maldição que até você teria medo de sofrer."],
    ["Se pudesse criar uma nova lei da física, qual seria?","Como alguém usaria essa lei para cometer a primeira fraude da história?"],
    ["Se sua personalidade fosse uma empresa, o que ela venderia?","Qual seria o motivo mais provável da sua falência?"],
    ["Invente uma profissão que ainda não existe. Quanto você cobraria pelo serviço?","Faça uma entrevista de emprego para contratar seu primeiro funcionário."],
    ["Se pudesse domesticar qualquer criatura, real ou fictícia, qual escolheria?","Ela precisa morar com você e comer o equivalente a metade do seu salário."],
    ["Se você fosse o vilão de uma história, qual seria sua motivação?","Agora explique por que o herói é o verdadeiro vilão."],
    ["Se pudesse adicionar uma função ao corpo humano, qual seria?","Um aplicativo passa a cobrar mensalidade por ela. Quanto você pagaria?"],
    ["Você precisa criar uma ilha independente. Qual é a primeira tradição que inventaria?","Todo turista precisa participar dela ao chegar."],
    ["Se os sonhos pudessem ser gravados e vendidos, que tipo de filme você produziria?","Seus pais serão os primeiros espectadores."],
    ["Você pode trazer um objeto de qualquer universo fictício para a realidade. Qual seria?","Ele só funciona quando ninguém está olhando."],
    ["Se pudesse construir uma cidade em qualquer lugar do universo, onde seria?","Você precisa convencer mil pessoas a se mudar para lá amanhã."],
    ["Se você tivesse uma loja de coisas impossíveis, quais seriam os três produtos mais vendidos?","Um cliente exige a devolução de uma lembrança que acabou de comprar."],
    ["Se sua vida tivesse um menu de configurações, o que você mudaria primeiro?","Para aumentar uma característica, precisa diminuir outra na mesma proporção."],
    ["Você pode criar um novo sentido humano. O que ele permitiria perceber?","Qual seria a situação mais constrangedora para usá-lo?"]
  ],
  [
    ["Você prefere conhecer todas as verdades do universo ou convencer qualquer pessoa de qualquer coisa?","Você nunca poderá revelar que possui essa habilidade."],
    ["Aceitaria R$ 10 milhões se, a cada ano, uma pessoa aleatória da sua vida esquecesse quem você é?","A primeira pessoa a esquecer será escolhida por você."],
    ["Você prefere viver mil anos seguidos ou dez vidas diferentes de cem anos, mantendo suas memórias?","Em cada nova vida, você nasce em uma época aleatória."],
    ["Se pudesse eliminar uma emoção da humanidade, qual seria?","Explique uma consequência terrível dessa decisão."],
    ["Você prefere ser amado por alguém que não ama ou amar alguém que nunca poderá ter?","Você precisa escolher a situação que viveria pelos próximos dez anos."],
    ["Voltaria aos cinco anos com todo o conhecimento atual, mesmo correndo o risco de nunca reencontrar seus amigos?","Você não poderá usar informações sobre investimentos ou apostas."],
    ["Você prefere pausar o tempo ou voltar dez segundos quantas vezes quiser?","Cada uso envelhece você em uma hora."],
    ["Se pudesse descobrir a data ou a causa da sua morte, qual escolheria?","Você também descobriria a mesma informação sobre quem mais ama."],
    ["Aceitaria ter sucesso em tudo se nunca mais sentisse satisfação pelas suas conquistas?","Todas as pessoas ao seu redor ficariam genuinamente felizes por você."],
    ["Você prefere ser a pessoa mais inteligente ou a mais sortuda do mundo?","Ninguém acreditará no seu talento, independentemente da escolha."],
    ["Você prefere viver sem música ou sem filmes e séries pelo resto da vida?","Você também perderá todas as lembranças relacionadas à sua escolha."],
    ["Você aceitaria receber R$ 100 mil por mês para nunca mais sair da sua cidade?","Todas as pessoas que você ama se mudariam para outro estado."],
    ["Você prefere que todos leiam sua mente por um dia ou que seu histórico de pesquisa seja exibido em público?","Você pode escolher a data, mas não pode apagar nada."],
    ["Se pudesse salvar todas as suas lembranças ou todos os seus bens, o que salvaria?","As pessoas que conheceram você ainda poderiam contar sua história."],
    ["Você viveria em um mundo perfeito mesmo sabendo que todas as pessoas nele são artificiais?","Elas sabem que são artificiais e pedem que você fique."]
  ],
  [
    ["Todos os animais agora conseguem falar. Qual espécie seria a mais insuportável?","Imite uma reclamação que esse animal faria sobre os humanos."],
    ["Toda vez que você entra em algum lugar, uma música começa a tocar. Qual seria?","Ela também toca quando você tenta entrar escondido."],
    ["Você precisa enfrentar cem versões suas de dez anos de idade. Qual é a estratégia?","Elas conhecem todos os seus pontos fracos."],
    ["Alienígenas te deram um minuto para justificar a existência da humanidade. O que você diria?","Eles acabaram de assistir a uma compilação de vídeos vergonhosos da internet."],
    ["Se os pensamentos aparecessem em legendas sobre a cabeça, qual profissão desapareceria primeiro?","Qual seria a primeira frase exibida sobre a sua cabeça agora?"],
    ["Você ganha R$ 1 milhão por mês, mas cada mentira faz surgir um pato que te acompanha por 24 horas. Aceita?","Meias-verdades também contam, e os patos gritam quando você tenta se explicar."],
    ["Se tivesse que substituir suas mãos por dois objetos, quais escolheria?","Você precisa preparar um jantar romântico hoje."],
    ["Você virou um fantasma e só pode assombrar uma pessoa. Quem seria e o que faria?","A pessoa acha que você é um espírito protetor."],
    ["Qual seria o pior animal para ter o tamanho de um cavalo?","Agora você precisa convencer alguém a ter um desses em casa."],
    ["Você precisa criar uma campanha publicitária para vender água de banho de dinossauro. Qual é o slogan?","O produto custa R$ 499 por litro."],
    ["Você acordou e descobriu que todos os seus móveis estão vivos. Qual deles te odeia mais?","Ele acaba de ser eleito representante dos outros móveis."],
    ["Se você fosse preso por um crime completamente ridículo, qual seria a manchete do jornal?","Faça seu discurso de defesa diante do juiz."],
    ["Seu cachorro ou gato ganhou acesso à internet. Qual seria a primeira pesquisa dele?","Ele também ganhou acesso ao seu cartão de crédito."],
    ["Um pombo começa a te seguir e afirma ser você no futuro. Como provaria que ele está falando a verdade?","Ele só consegue responder sim ou não, bicando seu sapato."],
    ["Você precisa esconder uma girafa em casa durante uma semana. Como faria?","Seu vizinho é um fiscal do zoológico."]
  ],
  [
    ["Você voltou ao ano de 1500 com o conhecimento atual. Como ficaria rico?","Você não fala o idioma das pessoas que encontrou."],
    ["Você tem R$ 1 bilhão para gastar em 24 horas, sem doar nem investir. O que compraria?","Tudo precisa caber dentro de um shopping."],
    ["Você recebeu um país para governar. Quais seriam suas três primeiras decisões?","Uma delas precisa ser extremamente impopular."],
    ["Se pudesse monopolizar legalmente qualquer produto do mundo, qual escolheria?","Você precisa garantir que as pessoas mais pobres ainda tenham acesso a ele."],
    ["Você precisa começar uma civilização do zero e pode levar cinco profissionais. Quais escolheria?","Uma dessas pessoas se recusa a trabalhar na própria área."],
    ["Se o dinheiro desaparecesse amanhã, qual habilidade sua garantiria sua sobrevivência?","Você precisa demonstrar seu valor em menos de uma hora."],
    ["Você pode contratar qualquer pessoa da história como conselheiro pessoal. Quem seria?","Ela terá poder de veto sobre uma decisão sua por mês."],
    ["Se pudesse tornar uma única coisa gratuita para toda a humanidade, o que seria?","Como você garantiria que essa coisa nunca acabasse?"],
    ["Você tem R$ 100 e sete dias para transformá-los em R$ 10 mil. Qual é o plano?","Você não pode usar internet nem pedir dinheiro emprestado."],
    ["O mundo precisa de uma nova moeda que não seja dinheiro. O que usaria?","Como impediria que os mais ricos acumulassem tudo?"],
    ["Você precisa sobreviver a um apocalipse com os três objetos mais próximos. Quais são suas chances?","Um desses objetos precisa servir de moeda de troca."],
    ["Você está preso em uma ilha e pode receber uma única entrega por mês. O que pediria primeiro?","A caixa não pode ser maior que uma mochila."],
    ["Você tem um terreno vazio, dez pessoas e um ano para fundar uma comunidade. Por onde começa?","No terceiro mês, chegam mais cinquenta pessoas."],
    ["Você tem que abrir um restaurante que serve apenas um prato. Qual seria?","O ingrediente principal dobra de preço toda sexta-feira."],
    ["Você pode levar uma tecnologia moderna para a Idade Média. Qual escolheria?","Você precisa ensinar as pessoas a reproduzi-la com os recursos da época."]
  ],
  [
    ["Qual defeito seu poderia se tornar uma qualidade nas circunstâncias certas?","Conte uma situação em que isso realmente aconteceu."],
    ["Se pudesse conversar com uma versão sua de outro universo, o que perguntaria primeiro?","Ela teve uma vida completamente diferente e parece mais feliz."],
    ["Qual característica sua seria mais perigosa se você tivesse poder absoluto?","Quem você escolheria para te impedir de passar dos limites?"],
    ["Se sua vida fosse um livro, qual seria o título do capítulo atual?","E qual título você gostaria de dar ao próximo?"],
    ["Em que atividade você acredita ser melhor do que 99% da humanidade?","Você apostaria um mês de salário nisso?"],
    ["Se as pessoas que te conhecem precisassem te definir em uma palavra, qual seria?","Qual palavra você gostaria que elas escolhessem?"],
    ["Você gostaria de conviver com uma pessoa exatamente igual a você?","Qual seria o motivo da primeira briga?"],
    ["Qual memória você escolheria reviver uma última vez, sem alterar nada?","Você poderia levar alguém para assistir. Quem seria?"],
    ["Se pudesse receber uma resposta absolutamente verdadeira para uma única pergunta, o que perguntaria?","A resposta seria conhecida por todas as pessoas envolvidas."],
    ["Se descobrisse que sua vida é uma simulação, sairia dela?","Você pode passar cinco minutos no mundo real antes de decidir."],
    ["Qual versão antiga de você mais se surpreenderia com quem você é hoje?","O que ela teria dificuldade de entender?"],
    ["Qual pequeno hábito de alguém faz você gostar imediatamente dessa pessoa?","E qual hábito provoca o efeito contrário?"],
    ["Se você pudesse guardar apenas uma fotografia da sua vida, qual seria?","Ela precisa representar algo que dinheiro nenhum poderia comprar."],
    ["Qual é uma coisa que você faria amanhã se tivesse certeza de que ninguém iria te julgar?","O que te impede de fazer isso hoje?"],
    ["Se o seu eu de 80 anos aparecesse agora e dissesse que você está esquecendo algo importante, o que seria?","Qual atitude você poderia tomar ainda hoje?"]
  ],
  [
    ["Escolha um superpoder e invente um defeito proporcional à força dele.","Outra pessoa pode piorar o defeito. Você ainda aceita o poder?"],
    ["Você pode se teletransportar para qualquer lugar, mas precisa deixar algo para trás. O que seria?","O preço aumenta a cada viagem."],
    ["Você consegue ler pensamentos. Qual seria a primeira pessoa que escolheria ouvir?","Essa pessoa também passa a ouvir os seus pensamentos."],
    ["Você se torna imortal. Como passaria os próximos mil anos?","A cada cem anos, precisa abandonar tudo e começar uma nova identidade."],
    ["Você pode materializar qualquer objeto imaginado. Qual seria o primeiro?","O objeto desaparece assim que você dorme."],
    ["Você consegue controlar o tempo por uma hora por dia. Como usaria esse poder?","Cada minuto alterado apaga um minuto aleatório da sua memória."],
    ["Você pode aprender qualquer habilidade em cinco minutos. Qual escolheria?","Para aprender uma nova, precisa esquecer outra que já domina."],
    ["Você consegue transformar qualquer mentira em realidade. Qual seria a primeira?","Você não controla as consequências indiretas."],
    ["Você pode entrar nos sonhos de qualquer pessoa. De quem seria o primeiro sonho?","Enquanto estiver lá, essa pessoa poderá entrar nas suas memórias."],
    ["Você consegue ressuscitar uma pessoa da história. Quem seria?","Ela vai morar com você durante um ano e depender financeiramente de você."],
    ["Você recebe três desejos ilimitados. Quais seriam?","Outra pessoa escolhe o preço de cada desejo antes de você confirmar."],
    ["Você pode ficar invisível quando quiser. Qual seria o primeiro uso desse poder?","Você fica completamente surdo enquanto está invisível."],
    ["Você pode conversar com qualquer versão futura de si mesmo. Qual idade escolheria?","Cada conversa muda o futuro e apaga aquela versão."],
    ["Você pode duplicar a si mesmo. Para que usaria seu clone?","Ele tem personalidade própria e exige metade de tudo que vocês ganharem."],
    ["Você pode roubar uma habilidade de qualquer pessoa do mundo. Qual escolheria?","A pessoa perde essa habilidade para sempre e sabe que foi você."]
  ]
];

export const QUESTIONS = DATA.flatMap((group, i) =>
  group.map(([text, twist], j) => ({ id: (i + 1) * 1000 + j, cat: i + 1, text, twist })));
export const byId = new Map(QUESTIONS.map(q => [q.id, q]));
