# Rascunho do texto legal para o registro de decisões (migração 49)

**Não publicado.** Vai para `src/components/Legal.tsx` (função `Privacidade`) só depois do OK do dono. As páginas legais usam o
tradutor do Google, então não precisa de `tx`.

## 1. Em "1. Quais dados tratamos", depois do item "O que você registra"

```html
<li><strong>Registro das recomendações:</strong> para conferir se as previsões e os conselhos do Consultor acertam e melhorá-los,
guardamos, ligados à sua conta, o que o Consultor previu ou recomendou em cada dia e os números que ele usou para isso (por
exemplo, valores de contas, saldos e previsões do mês), e depois o que realmente aconteceu. São dados seus, sob as mesmas
regras de isolamento do restante, e <strong>não são vendidos nem enviados a empresas de análise ou publicidade</strong>.
Guardamos também suas escolhas no app, como o que você quer pagar primeiro e as respostas às perguntas do Consultor.</li>
```

## 2. Em "5. Por quanto tempo guardamos", acrescentar ao fim do primeiro período

```html
O registro das recomendações e das previsões é apagado automaticamente depois de 18 meses, e junto com a conta quando você a exclui.
```

## 3. Em "7. Segurança"

Nada a mudar: as tabelas novas seguem o isolamento por usuário já descrito.

## Pontos para o dono confirmar
- 18 meses é o prazo certo? (Quanto maior, melhor a calibração; quanto menor, menos dado guardado.)
- Quer um botão para a pessoa apagar o registro antes dos 18 meses? Hoje só sai com a conta. Recomendo incluir em "Apagar meus dados".
