-- «Матрица» — схема для ЧИСТОЙ базы на хостинге (TiDB Cloud / filess.io / локальный MySQL).
-- Отличие от «бд/TM script.sql»: без CREATE SCHEMA/USE и без префиксов `task_meneger.` —
-- выполняйте скрипт внутри уже созданной базы. Идемпотентен (IF NOT EXISTS / INSERT IGNORE).
-- Администратора создаёт сервер при первом старте (server/src/bootstrap.js).

SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0;
SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0;
SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';


-- -----------------------------------------------------
-- Table `importance`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `importance` (
  `importance_id` INT NOT NULL AUTO_INCREMENT,
  `i_status` VARCHAR(45) NOT NULL,
  PRIMARY KEY (`importance_id`),
  UNIQUE KEY `i_status_UNIQUE` (`i_status`))
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `urgency`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `urgency` (
  `urgency_id` INT NOT NULL AUTO_INCREMENT,
  `u_status` VARCHAR(45) NOT NULL,
  PRIMARY KEY (`urgency_id`),
  UNIQUE KEY `u_status_UNIQUE` (`u_status`))
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `roles`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `roles` (
  `role_id` INT NOT NULL AUTO_INCREMENT,
  `role_name` VARCHAR(50) NOT NULL,
  PRIMARY KEY (`role_id`),
  UNIQUE KEY `role_name_UNIQUE` (`role_name`))
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `users`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `user_id` INT NOT NULL AUTO_INCREMENT,
  `login` VARCHAR(50) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role_id` INT NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `login_UNIQUE` (`login`),
  INDEX `fk_users_roles1_idx` (`role_id` ASC),
  CONSTRAINT `fk_users_roles1`
    FOREIGN KEY (`role_id`)
    REFERENCES `roles` (`role_id`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION)
ENGINE = InnoDB;

-- -----------------------------------------------------
-- Table `tasks`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `tasks` (
  `task_id` INT NOT NULL AUTO_INCREMENT,
  `task_name` VARCHAR(100) NOT NULL,
  `deadline` DATE NULL,
  `is_daily` TINYINT(1) NOT NULL DEFAULT 0,
  `done_date` DATE NULL,
  `urgency_id` INT NOT NULL,
  `importance_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  PRIMARY KEY (`task_id`),
  INDEX `fk_tasks_urgency_idx` (`urgency_id` ASC),
  INDEX `fk_tasks_importance1_idx` (`importance_id` ASC),
  INDEX `fk_tasks_users1_idx` (`user_id` ASC),
  CONSTRAINT `fk_tasks_urgency`
    FOREIGN KEY (`urgency_id`)
    REFERENCES `urgency` (`urgency_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `fk_tasks_importance1`
    FOREIGN KEY (`importance_id`)
    REFERENCES `importance` (`importance_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `fk_tasks_users1`
    FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE)
ENGINE = InnoDB;


-- =====================================================
-- СИДЫ справочников (id фиксированы контрактом приложения)
-- =====================================================
INSERT IGNORE INTO `roles` (`role_id`, `role_name`) VALUES (1, 'user'), (2, 'admin');
INSERT IGNORE INTO `importance` (`importance_id`, `i_status`) VALUES (1, 'важная'), (2, 'неважная');
INSERT IGNORE INTO `urgency` (`urgency_id`, `u_status`) VALUES (1, 'срочная'), (2, 'несрочная');

SET SQL_MODE=@OLD_SQL_MODE;
SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS;
SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS;