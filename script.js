let acessoLiberado = false;

// ==========================================
// 1. FUNÇÕES DE UTILIDADE
// ==========================================
function validarCPF(cpf) {
    cpf = cpf.replace(/[^\d]+/g, '');
    if (cpf.length !== 11 || !!cpf.match(/(\d)\1{10}/)) return false;
    return true;
}

function calcularIdade(nascimento) {
    const hoje = new Date();
    const dataNasc = new Date(nascimento);
    let idade = hoje.getFullYear() - dataNasc.getFullYear();
    const m = hoje.getMonth() - dataNasc.getMonth();
    if (m < 0 || (m === 0 && hoje.getDate() < dataNasc.getDate())) { idade--; }
    return idade;
}

// ==========================================
// 2. LÓGICA DE AUTH
// ==========================================
function alternarTela(tipo) {
    document.getElementById('box-login').style.display = tipo === 'cadastro' ? 'none' : 'block';
    document.getElementById('box-cadastro').style.display = tipo === 'cadastro' ? 'block' : 'none';
}

function validarERegistrar() {
    const nome = document.getElementById('cad-nome').value;
    const cpf = document.getElementById('cad-cpf').value;
    const nasc = document.getElementById('cad-nascimento').value;
    const email = document.getElementById('cad-email').value;
    const pass = document.getElementById('cad-pass').value;

    if (!nome || !cpf || !nasc || !email || !pass) { alert("Preencha todos os campos!"); return; }
    if (calcularIdade(nasc) < 18) { alert("🚫 Apenas para maiores de 18 anos."); return; }
    if (!validarCPF(cpf)) { alert("⚠️ CPF inválido."); return; }

    localStorage.setItem('usuarioPortal', email);
    localStorage.setItem('senhaPortal', pass);
    localStorage.setItem('nomeUsuario', nome);
    localStorage.setItem('senhaPlus', "2026"); 

    alert("Cadastro realizado!");
    alternarTela('login');
}

function fazerLogin() {
    const userEntrada = document.getElementById('user-login').value;
    const passEntrada = document.getElementById('pass-login').value;
    if (userEntrada === localStorage.getItem('usuarioPortal') && passEntrada === localStorage.getItem('senhaPortal')) {
        document.getElementById('tela-auth').style.display = 'none';
        document.getElementById('app-principal').style.display = 'block';
        alert(`Bem-vindo, ${localStorage.getItem('nomeUsuario')}! ❤️`);
    } else { alert("Dados incorretos!"); }
}

function fazerLogout() {
    if (confirm("Deseja sair do Portal?")) {
        location.reload();
    }
}

// ==========================================
// 3. NAVEGAÇÃO PRINCIPAL
// ==========================================
function mostrar(aba) {
    const telaSorteio = document.getElementById('conteudo');
    const abaDesabafo = document.getElementById('aba-desabafo');
    const abaConfig = document.getElementById('aba-config');
    const corpo = document.body;

    telaSorteio.style.display = 'none';
    abaDesabafo.style.display = 'none';
    abaConfig.style.display = 'none';

    if (aba === 'plus') corpo.classList.add('plus18-active');
    else corpo.classList.remove('plus18-active');

    if (aba === 'desabafo') {
        abaDesabafo.style.display = 'block';
        carregarRelatos();
    } 
    else if (aba === 'config') {
        abaConfig.style.display = 'block';
        preencherDadosConfig();
        gerenciarCodigoVinculo(); 
    }
    else {
        telaSorteio.style.display = 'block';
        gerarSorteio(aba);
    }
}

// ==========================================
// 4. CONFIGURAÇÕES DO PERFIL
// ==========================================
function preencherDadosConfig() {
    document.getElementById('edit-nome').value = localStorage.getItem('nomeUsuario') || "";
    document.getElementById('edit-email').value = localStorage.getItem('usuarioPortal') || "";
    document.getElementById('edit-pass').value = localStorage.getItem('senhaPortal') || "";
    
    const idCasal = localStorage.getItem('idCasal');
    if (idCasal && typeof db !== 'undefined') {
        db.ref('casais/' + idCasal + '/senhaPlus').once('value').then((snapshot) => {
            const senhaNuvem = snapshot.val();
            document.getElementById('edit-pass-plus').value = senhaNuvem || "2026";
        });
    } else {
        document.getElementById('edit-pass-plus').value = localStorage.getItem('senhaPlus') || "2026";
    }
}

function salvarAlteracoes() {
    const novoNome = document.getElementById('edit-nome').value;
    const novaSenha = document.getElementById('edit-pass').value;
    const novaSenhaPlus = document.getElementById('edit-pass-plus').value;

    if (!novoNome || !novaSenha || !novaSenhaPlus) {
        alert("Preencha todos os campos!");
        return;
    }

    localStorage.setItem('nomeUsuario', novoNome);
    localStorage.setItem('senhaPortal', novaSenha);
    localStorage.setItem('senhaPlus', novaSenhaPlus);

    const idCasal = localStorage.getItem('idCasal');
    if (idCasal && typeof db !== 'undefined') {
        db.ref('casais/' + idCasal).update({ senhaPlus: novaSenhaPlus });
    }

    alert("Dados atualizados e sincronizados! 💎");
}

// ==========================================
// 5. MURAL DE RELATOS
// ==========================================
function salvarRelato() {
    const texto = document.getElementById('texto-relato').value;
    const anonimo = document.getElementById('check-anonimo').checked;
    const emailUsuario = localStorage.getItem('usuarioPortal');
    const idSincronia = localStorage.getItem('idCasal') || emailUsuario.replace(/\./g, '_');

    if (!texto.trim()) return;

    const novoRelato = {
        autorEmail: emailUsuario,
        autorNome: anonimo ? "Anônimo" : localStorage.getItem('nomeUsuario'),
        conteudo: texto,
        data: new Date().toLocaleString('pt-BR'),
        timestamp: Date.now()
    };

    db.ref('relatos/' + idSincronia).push(novoRelato);
    document.getElementById('texto-relato').value = "";
}

function carregarRelatos() {
    const emailUsuario = localStorage.getItem('usuarioPortal');
    const idSincronia = localStorage.getItem('idCasal') || emailUsuario.replace(/\./g, '_');
    const feed = document.getElementById('feed-relatos');

    db.ref('relatos/' + idSincronia).orderByChild('timestamp').on('value', (snapshot) => {
        const dados = snapshot.val();
        if (!dados) {
            feed.innerHTML = "<p>Nenhum relato ainda...</p>";
            return;
        }
        const lista = Object.keys(dados).map(key => ({
            idFirebase: key,
            ...dados[key]
        })).reverse();

        feed.innerHTML = lista.map(r => {
            const ehMeu = r.autorEmail === emailUsuario;
            return `
                <div class="relato-item">
                    <div style="display: flex; justify-content: space-between;">
                        <strong>👤 ${r.autorNome}</strong>
                        ${ehMeu ? `<button class="btn-delete" onclick="excluirRelato('${r.idFirebase}')">🗑️</button>` : ''}
                    </div>
                    <p>"${r.conteudo}"</p>
                    <span class="data-relato">🕒 ${r.data}</span>
                </div>
            `;
        }).join('');
    });
}

function excluirRelato(idFirebase) {
    if (confirm("Deseja apagar esse relato da nuvem?")) {
        const emailUsuario = localStorage.getItem('usuarioPortal');
        const idSincronia = localStorage.getItem('idCasal') || emailUsuario.replace(/\./g, '_');
        db.ref(`relatos/${idSincronia}/${idFirebase}`).remove();
    }
}

// ==========================================
// 6. LÓGICA DE SORTEIO (SUAS LISTAS MANTIDAS)
// ==========================================
function gerarSorteio(aba) {
    const tela = document.getElementById('conteudo');
    let titulo = "";
    let lista = [];

    if (aba === 'principal') {
        titulo = "🍽️ Prato Principal";
        lista = ["Lasanha à Bolonhesa", "Strogonoff de Carne", "Feijoada Completa", "Risoto de Camarão", "Nhoque ao Sugo", 
            "Frango com Creme de Milho", "Moqueca de Peixe", "Picanha na Brasa", "Parmegiana", "Mac n Cheese", 
            "Bife à Cavalo", "Peixe Grelhado", "Yakisoba", "Escondidinho", "Risoto de Funghi", "Talharim ao Pesto", 
            "Arroz de Carreteiro", "Baião de Dois", "Filé Mignon", "Salmão ao Maracujá", "Costelinha BBQ", "Picanha na Brasa", "Bife à Parmegiana", 
            "Boeuf Bourguignon", "Strogonoff de Carne", "Costela no Bafo", "Frango Assado com Batatas", "Frango à Kiev", "Coq au Vin", 
            "Sobrecoxa ao Molho de Laranja", "Galinha Caipira com Quiabo",
             "Salmão Grelhado ao Molho de Maracujá", "Moqueca (Capixaba ou Baiana)", "Bacalhoada", "Paella", 
             "Risoto de Camarão", "Lasanha à Bolonhesa", "Espaguete à Carbonara", "Nhoque ao Sugo", "Canelone de Presunto e Queijo", "Risoto de Funghi", 
             "Feijoada Completa", "Cuscuz Marroquino com Legumes", "Cassoulet", "Ratatouille", "Baião de Dois", "Yakisoba", "Pad Thai", "Pato de Pequim"];

    } else if (aba === 'lanches') {
        titulo = "🍔 Lanches";
        lista = ["X-Burguer Artesanal", "Hot Dog Completo", "Beirute de Filé", "Pizza de Calabresa", 
            "Tacos de Carne", "Subway", "Kebab de Cordeiro", "Misto Quente", "Shawarma", "Burrito",
            "Pizza de 4 Queijos", "Hambúrguer de Frango", "X-Tudo", "Pizza Marguerita", "X-Salada Clássico", "Cheese Bacon (X-Bacon)", "Hambúrguer de Costela", "Smash Burguer", "X-Tudo (Podrão)",
             "Misto Quente", "Bauru", "Beirute de Filé Mignon", "Americano", "Sanduíche de Pernil", "Buraco Quente", "Club Sandwich", "Cachorro Quente Prensado", "Hot Dog Americano",  "Choripán",
            "Lanche de Mortadela", "Tacos Mexicanos", "Burrito de Frango", "Kebab", "Shawarma", "Falafel no Pão", "Francesinha" ];
 
    } else if (aba === 'petiscos') {
        titulo = "🥗 Petiscos";
        lista = ["Bruschetta", "Bolinho de Bacalhau", "Batata com Cheddar", "Tábua de Frios", "Coxinha", 
            "Anéis de Cebola", "Pão de Alho", "Dadinho de Tapioca", "Iscas de Peixe", "Nachos", "Camarão Alho e Óleo", "Batata Frita com Cheddar e Bacon",
            "Coxinha de Frango com Catupiry", "Bolinho de Bacalhau", "Anéis de Cebola (Onion Rings)", "Dadinhos de Tapioca com Geléia de Pimenta", 
            "Pastelzinho de Feira (Carne, Queijo e Palmito)", "Iscas de Peixe Empanadas", "Frango a Passarinho", "Calabresa Acebolada",
            "Panceta Crocante (Torresmo)", "Picanha no Rechaud", "Coração de Galinha no Alho e Óleo","Espetinhos Variados", "Carne de Sol com Macaxeira (Mandioca)",
            "Tábua de Frios Premium", "Bruschettas de Tomate e Manjericão", "Nachos com Guacamole e Sour Cream", "Carpaccio de Carne",
            "Amendoim Torrado e Temperado", "Caponata de Berinjela com Torradas","Queijo Coalho com Mel", "Provolone à Milanesa", "Camarão Alho e Óleo",
            "Pão de Alho Recheado" ];

    } else if (aba === 'doces') {
        titulo = "🍦 Doces";
        lista = [ "Pudim", "Petit Gâteau", "Açaí Completo", "Fondue de Chocolate", "Bolo de Cenoura", 
            "Torta de Limão", "Waffle com Mel", "Mousse de Maracujá",
            "Brownie", "Brigadeiro", "Churros", "Petit Gâteau com Sorvete", "Brownie com Calda de Caramelo",
            "Fondue de Chocolate com Frutas", "Brigadeiro de Colher Gourmet", "Mousse de Chocolate Meio Amargo", 
            "Palha Italiana Caseira", "Pudim de Leite Condensado", "Torta de Limão com Merengue", 
            "Cheesecake de Frutas Vermelhas", "Banoffee", "Pave de Baunilha e Chocolate", "Tiramisù",
            "Açaí Completo", "Banana Split", "Sorvete de Massa com Farofa Crocante", "Mousse de Maracujá",
            "Salada de Frutas com Mel e Hortelã", "Churros com Doce de Leite", "Bolo de Cenoura com Cobertura de Chocolate",
            "Waffle com Nutella e Morango","Petit Fours (Biscoitinhos Finos)" ];
 
    } else if (aba === 'bebidas') {
        titulo = "🥤 Bebidas";
        lista = ["Milkshake", "Suco de Laranja", "Soda Italiana", "Limonada Suíça", "Chocolate Quente", 
            "Frappuccino", "Pink Lemonade", "Smoothie de Manga", "Água de Coco", "Café Expresso", "Vinho", "Quentão sem álcool", "Suco mid de balnilha", 
            "Suco de Maracujá", "Suco de Abacaxi com Hortelã", "Suco de Melancia", "Suco de Uva", "Suco de Morango com Leite", "Suco de Limão com Gengibre", 
            "Suco de Caju", "Suco de Acerola", "Suco de Goiaba", "Suco de Maracujá com Laranja", "Pink Lemonade", 
            "Soda Italiana de Maçã Verde", "Milkshake de Ninho com Nutella", "Smoothie de Manga e Maracujá",  "Suco de Abacaxi com Hortelã", "Limonada Suíça Cremosa",
            "Chocolate Quente com Marshmallow", "Frappuccino de Caramelo",   "Vinho Tinto Malbec", 
            "Vinho Branco Sauvignon Blanc", "Espumante Brut", "Caipirinha de Limão Tradicional", "Gin Tônica com Especiarias",  "Moscow Mule com Espuma de Gengibre",
            "Aperol Spritz",  "Mojito de Hortelã",  "Batidinha de Morango","Café Expresso Premium", "Chá Gelado de Pêssego"];

    } else if (aba === 'verdade') {
        titulo = "😇 Verdade";
        lista =  ["Qual foi a primeira coisa que notou em mim?", "Qual música te faz lembrar de mim?", 
                "Qual momento percebeu que me amava?", "Se pudesse reviver um dia nosso, qual seria?", 
                "Qual apelido você mais gosta?", "O que achou do nosso primeiro beijo?", 
                "Qual característica minha você quer que nossos filhos tenham?", "O que mais ama no meu cheiro?", 
                "Qual foi o melhor elogio que já te fiz?", "Qual sua primeira impressão real de mim?", 
                "O que pensou quando nos falamos a primeira vez?", "Qual peça de roupa minha você mais gosta?", 
                "Qual o encontro mais memorável?", "O que eu faço que te faz sorrir?", 
                "Qual sua foto favorita nossa?", "Se fôssemos um filme, qual seria o título?",
            "Onde nos vê daqui a 10 anos?", "Qual seu maior medo sobre nós?", 
                "O que te faz se sentir mais amado(a)?", "Se pudéssemos morar em qualquer lugar, onde seria?", 
                "Qual o maior aprendizado que teve comigo?", "Qual segredo bobo nunca contou por vergonha?", 
                "Como descreveria nossa conexão?", "Qual promessa nunca quer quebrar?", 
                "O que 'amor' significa para você?", "Qual sonho quer que eu te ajude a realizar?", 
                "O que mudaria na nossa rotina?", "Qual a coisa mais importante que já fiz por você?", 
                "Qual minha maior qualidade?", "O que te dá mais orgulho em mim?", 
                "Qual nossa maior força como casal?", "O que mais admira em mim?",
            "Qual mico mais engraçado passamos?", "Se eu fosse um animal, qual seria?", 
                "Quem morreria primeiro num apocalipse zumbi?", "Qual minha mania mais estranha?", 
                "Se trocássemos de corpo, o que faria primeiro?", "Qual a coisa mais doida que já pensou sobre mim?", 
                "Quem é o mais teimoso?", "Se eu ganhasse na loteria, o que me pediria?", 
                "Qual pior mania eu tenho que aguentar?", "Se fôssemos desenho animado, quem seríamos?", 
                "Qual meu hábito que mais te faz rir?", "Quem demora mais no banho?", "Se eu fosse um super-herói, qual seria meu poder?",
                 "Qual a coisa mais engraçada que já fiz por você?", "Se fôssemos um casal famoso, quem seríamos?", "Qual a coisa mais boba que já discutimos?" ];
            
    } else if (aba === 'desafio') {
        titulo = "🔥 Desafio";
        lista = ["Dê um beijo de 1 minuto agora.", "Massagem nos pés por 5 minutos.", "Fale 5 coisas que ama em mim.", 
                "Mande uma mensagem fofa no Whats agora.", "Dê 10 beijos rápidos.", "Beijo na testa e diga 'eu te amo'.", 
                "Dance uma música lenta comigo.", "Carinho no cabelo por 2 minutos.", "Me carregue no colo.", 
                "Cante um trecho da nossa música.", "Faça um cafuné caprichado.", "Me dê um abraço de urso de 30 segundos.", 
                "Imite um animal e eu adivinho.", "Tente me fazer rir em 30 segundos.", "Poste uma foto nossa nos Stories.", 
                "Faça 10 polichinelos gritando meu nome.", "Imite meu jeito por 2 minutos.", "Mostre a última foto da galeria.", 
                "Declaração de amor rimada.", "Troque de lugar comigo e aja como eu.", "Faça uma careta e tire selfie comigo.", 
                "Fique 1 minuto sem piscar olhando pra mim.", "Tente me vender um objeto aleatório da sala.", "Faça uma serenata improvisada para mim."];

    } else if (aba === 'plus') {
        if (!acessoLiberado) {
            let senhaDigitada = prompt("Acesso restrito 🔞. Digite a senha:");
            let senhaReal = localStorage.getItem('senhaPlus') || "2026";

            if (senhaDigitada === senhaReal) {
                acessoLiberado = true;
            } else {
                alert("Senha errada!");
                return;
            }
        }
        titulo = "🔞 Vale Especial";
        lista = ["🎟️ Vale um beijo demorado onde você quiser.", "🎟️ Vale um strip-tease especial.", 
                "🎟️ Vale 15 min de massagem com óleo.", "🎟️ Vale sussurrar uma fantasia.", 
                "🎟️ Vale escolher minha próxima roupa.", "🎟️ Vale uma foto ousada agora.", 
                "🎟️ Vale 10 min de provocação sem revidar.", "🎟️ Vale um beijo de cinema.", 
                "🎟️ Vale usar aquele acessório que gosto.", "🎟️ Vale uma massagem relaxante completa.",
                "🎟️ Vale realizar uma fantasia hoje.", "🎟️ Vale uma noite focada no seu prazer.", 
                "🎟️ Vale testar uma posição nova.", "🎟️ Vale uma 'rapidinha' em lugar diferente.", 
                "🎟️ Vale 3 desejos picantes agora.", "🎟️ Vale usar gel que esquenta/esfria.", 
                "🎟️ Vale 1 hora de vale-tudo entre quatro paredes.", "🎟️ Vale um banho juntos.", 
                "🎟️ Vale escolher o local do próximo 'round'.", "🎟️ Vale um jantar romântico seguido de ação.", "🎟️ Vale sexo agressivo.",
                "🎟️ Vale Sexo amarrado.", "🎟️ Vale sexo com o(a) parceiro(a) vendado", "🎟️ Vale uma fantasia: Você escolhe e eu realizo hoje",
                "🎟️ Vale Massagem Tântrica com óleo e velas",  "🎟️ Vale Strip-tease com sua música favorita","🎟️ Vale 'Sim' para tudo por 1 hora", 
                "🔥 Desafio: Percorrer meu corpo com gelo até derreter", "🔥 Desafio: 10 minutos de sentidos vendados", "🎟️ Vale Rapidinha em lugar inusitado", "🎟️ Vale Banho a Dois com muita espuma",
                "🔥 Desafio: Sussurre no meu ouvido o que quer fazer agora","🎟️ Vale Inversão de Papéis: Hoje você manda", "🎟️ Vale Cinema Privado com interrupções",
                "🔥 Desafio: 15 minutos sem usar as mãos","🎟️ Vale Noite de Hotel para fugir da rotina", "🎟️ Vale Jantar totalmente Nu(a)","🔥 Desafio: Beije cada centímetro, exceto a boca",
                "🎟️ Vale Foto Ousada enviada agora"];
    }

    if (lista.length > 0) {
        let escolha = lista[Math.floor(Math.random() * lista.length)];
        tela.innerHTML = `
            <div class="resultado-card">
                <h2>${titulo}</h2>
                <h1>${escolha}</h1>
                <button class="btn-sortear" onclick="mostrar('${aba}')">Sortear outro</button>
            </div>
        `;
    }
}

// ==========================================
// 7. MODO ESCURO
// ==========================================
function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    const modoAtual = document.body.classList.contains('dark-mode') ? 'dark' : 'light';
    localStorage.setItem('temaPortal', modoAtual);
}

window.onload = function() {
    const temaSalvo = localStorage.getItem('temaPortal');
    if (temaSalvo === 'dark') document.body.classList.add('dark-mode');
};

// ==========================================
// 8. EVENTOS E CÓDIGOS
// ==========================================
document.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
        const boxLogin = document.getElementById('box-login');
        const boxCadastro = document.getElementById('box-cadastro');
        const appPrincipal = document.getElementById('app-principal');
        const abaDesabafo = document.getElementById('aba-desabafo');

        if (appPrincipal.style.display === 'none') {
            if (boxLogin.style.display !== 'none') fazerLogin();
            else if (boxCadastro.style.display !== 'none') validarERegistrar();
        } 
        else if (abaDesabafo.style.display === 'block') {
            if (document.activeElement.id === "texto-relato") salvarRelato();
        }
    }
});

function gerenciarCodigoVinculo() {
    let meuCod = localStorage.getItem('meuCodigoVinculo');
    if (!meuCod) {
        meuCod = 'RS-' + Math.random().toString(36).substr(2, 9).toUpperCase();
        localStorage.setItem('meuCodigoVinculo', meuCod);
    }
    document.getElementById('meu-codigo').value = meuCod;
}

function copiarCodigo() {
    const input = document.getElementById('meu-codigo');
    input.select();
    document.execCommand("copy");
    alert("Código copiado! Mande para seu par. 💌");
}

function vincularContas() {
    const codPar = document.getElementById('codigo-parceiro').value.trim();
    if (!codPar) return alert("Digite o código do seu parceiro(a)!");
    if (codPar === localStorage.getItem('meuCodigoVinculo')) return alert("Você não pode vincular seu próprio código! 😂");

    const idCasal = `CASAL-${Date.now()}`; 
    localStorage.setItem('idCasal', idCasal);
    localStorage.setItem('codigoParceiro', codPar);
    alert("✨ Contas Vinculadas! Agora vocês compartilham o mesmo Portal.");
}