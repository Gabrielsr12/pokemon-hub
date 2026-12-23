Site.gate(boot).catch(err => { Loader.fail(); $('#count').textContent = 'Não foi possível carregar os dados. Recarregue a página para tentar de novo.'; console.error(err); });
