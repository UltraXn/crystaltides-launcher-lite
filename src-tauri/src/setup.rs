//! Pasos de la instalación y la desinstalación, para que su ventana enseñe el avance real.

use std::cell::Cell;

/// Paso en curso. Es también el contenido del evento `setup-step`.
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SetupStep {
    Folder,
    Files,
    Shortcuts,
    #[cfg_attr(not(windows), allow(dead_code))]
    Registry,
}

/// Se llama al empezar cada paso.
pub type OnStep<'a> = &'a dyn Fn(SetupStep);

/// Fallo con el paso en el que se detuvo, o sin paso si no llegó a tocar nada.
#[derive(Debug, PartialEq, Eq, serde::Serialize)]
pub struct SetupError {
    pub step: Option<SetupStep>,
    pub message: String,
}

/// Ejecuta `work` avisando de cada paso con `emit`. El paso viaja dentro del error porque el
/// evento y la respuesta del comando van por canales distintos y pueden llegar desordenados.
pub fn run_steps(
    emit: impl Fn(SetupStep),
    work: impl FnOnce(OnStep) -> Result<(), String>,
) -> Result<(), SetupError> {
    let current = Cell::new(None);
    work(&|step| {
        current.set(Some(step));
        emit(step);
    })
    .map_err(|message| SetupError {
        step: current.get(),
        message,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    #[test]
    fn error_carries_the_step_where_it_stopped() {
        let seen = RefCell::new(Vec::new());
        let result = run_steps(
            |step| seen.borrow_mut().push(step),
            |on_step| {
                on_step(SetupStep::Folder);
                on_step(SetupStep::Files);
                Err("Acceso denegado. (os error 5)".to_string())
            },
        );

        assert_eq!(*seen.borrow(), [SetupStep::Folder, SetupStep::Files]);
        let error = result.unwrap_err();
        assert_eq!(error.step, Some(SetupStep::Files));
        assert_eq!(
            serde_json::to_value(&error).unwrap(),
            serde_json::json!({ "step": "files", "message": "Acceso denegado. (os error 5)" })
        );
    }

    #[test]
    fn error_before_the_first_step_has_no_step() {
        let error = run_steps(|_| (), |_| Err("Ruta no autorizada".to_string())).unwrap_err();
        assert_eq!(error.step, None);
    }
}
