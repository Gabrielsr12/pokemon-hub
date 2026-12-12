boot().catch(err => { $('#count').textContent = 'Não foi possível carregar os dados. Recarregue a página para tentar de novo.'; console.error(err); });
